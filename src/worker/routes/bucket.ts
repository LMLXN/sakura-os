import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, BucketCategoryItem, UserId } from '../types';
import { sendWechatPush } from '../services/wechatPush';
import {
  buildSetBucketCategoriesStmt,
  getBucketCategories,
  setBucketCategories
} from '../services/settingsStore';

interface BucketRow {
  id: string;
  category: string;
  title: string;
  done: number;
  done_date: string | null;
  media_id: string | null;
  created_by: UserId;
  created_at: number;
}

const MAX_CATEGORIES = 30;

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, '请输入主体名称')
  .max(24, '主体名称最多 24 个字')
  .refine((v) => v !== '全部', '主体名称不能为「全部」');

const createCategorySchema = z.object({
  name: categoryNameSchema
});

const updateCategorySchema = z.object({
  name: categoryNameSchema
});

const reorderCategoriesSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1)
});

const deleteCategorySchema = z.object({
  mode: z.enum(['move', 'delete_items']).optional(),
  targetCategoryId: z.string().trim().min(1).optional()
});

const createBucketSchema = z.object({
  category: categoryNameSchema,
  title: z.string().trim().min(1, '请输入想一起做的事').max(120, '条目内容最多 120 个字')
});

const updateBucketSchema = z
  .object({
    title: z.string().trim().min(1, '条目内容不能为空').max(120, '条目内容最多 120 个字').optional(),
    category: categoryNameSchema.optional()
  })
  .refine((v) => v.title !== undefined || v.category !== undefined, {
    message: '请提供要修改的内容'
  });

function mapRow(row: BucketRow) {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    done: row.done === 1,
    doneDate: row.done_date,
    mediaId: row.media_id,
    createdBy: row.created_by,
    createdAt: row.created_at
  };
}

export const bucketRoutes = new Hono<AppEnv>();

// GET /api/bucket - 获取全部清单主体与子条目
bucketRoutes.get('/', async (c) => {
  const [categories, res] = await Promise.all([
    getBucketCategories(c.env.DB),
    c.env.DB.prepare(
      `SELECT id, category, title, done, done_date, media_id, created_by, created_at
       FROM bucket_items
       ORDER BY created_at DESC`
    ).all<BucketRow>()
  ]);

  const rows = res.results || [];
  const knownNames = new Set(categories.map((cat) => cat.name));
  let reconciled = false;

  for (const row of rows) {
    const name = row.category.trim();
    if (!name || name === '全部' || knownNames.has(name)) continue;
    knownNames.add(name);
    categories.push({ id: `cat-${crypto.randomUUID()}`, name });
    reconciled = true;
  }

  if (reconciled) {
    await setBucketCategories(c.env.DB, categories);
  }

  return c.json({
    categories,
    items: rows.map(mapRow)
  });
});

// POST /api/bucket/categories - 新增清单主体
bucketRoutes.post('/categories', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '主体名称格式不正确' }, 400);
  }

  const categories = await getBucketCategories(c.env.DB);
  if (categories.length >= MAX_CATEGORIES) {
    return c.json({ error: `最多可创建 ${MAX_CATEGORIES} 个清单主体` }, 400);
  }

  if (categories.some((cat) => cat.name === parsed.data.name)) {
    return c.json({ error: '该清单主体已存在' }, 409);
  }

  const created: BucketCategoryItem = {
    id: `cat-${crypto.randomUUID()}`,
    name: parsed.data.name
  };
  const nextCategories = [...categories, created];
  await setBucketCategories(c.env.DB, nextCategories);

  return c.json({ category: created, categories: nextCategories }, 201);
});

// PATCH /api/bucket/categories/reorder - 调整清单主体排序
bucketRoutes.patch('/categories/reorder', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = reorderCategoriesSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '排序参数无效' }, 400);
  }

  const categories = await getBucketCategories(c.env.DB);
  const { ids } = parsed.data;
  if (ids.length !== categories.length) {
    return c.json({ error: '排序参数无效' }, 400);
  }

  const byId = new Map(categories.map((cat) => [cat.id, cat]));
  const seen = new Set<string>();
  const reordered: BucketCategoryItem[] = [];

  for (const id of ids) {
    if (seen.has(id)) {
      return c.json({ error: '排序参数无效' }, 400);
    }
    const found = byId.get(id);
    if (!found) {
      return c.json({ error: '排序参数无效' }, 400);
    }
    seen.add(id);
    reordered.push(found);
  }

  await setBucketCategories(c.env.DB, reordered);
  return c.json({ categories: reordered });
});

// PATCH /api/bucket/categories/:id - 重命名清单主体并同步更新子条目归属
bucketRoutes.patch('/categories/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '主体名称格式不正确' }, 400);
  }

  const categories = await getBucketCategories(c.env.DB);
  const target = categories.find((cat) => cat.id === id);
  if (!target) {
    return c.json({ error: '未找到该清单主体' }, 404);
  }

  const newName = parsed.data.name;
  if (target.name === newName) {
    return c.json({
      category: target,
      categories,
      oldName: target.name,
      newName
    });
  }

  if (categories.some((cat) => cat.id !== id && cat.name === newName)) {
    return c.json({ error: '已有同名清单主体' }, 409);
  }

  const nextCategories = categories.map((cat) =>
    cat.id === id ? { ...cat, name: newName } : cat
  );

  await c.env.DB.batch([
    buildSetBucketCategoriesStmt(c.env.DB, nextCategories),
    c.env.DB.prepare('UPDATE bucket_items SET category = ? WHERE category = ?').bind(
      newName,
      target.name
    )
  ]);

  return c.json({
    category: { id: target.id, name: newName },
    categories: nextCategories,
    oldName: target.name,
    newName
  });
});

// DELETE /api/bucket/categories/:id - 删除清单主体（支持空主体直删、迁移子条目或连同删除）
bucketRoutes.delete('/categories/:id', async (c) => {
  const id = c.req.param('id');
  const rawBody = await c.req.json().catch(() => ({}));
  const parsed = deleteCategorySchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return c.json({ error: '删除参数格式不正确' }, 400);
  }

  const categories = await getBucketCategories(c.env.DB);
  const target = categories.find((cat) => cat.id === id);
  if (!target) {
    return c.json({ error: '未找到该清单主体' }, 404);
  }

  const countRow = await c.env.DB.prepare(
    'SELECT COUNT(*) AS count FROM bucket_items WHERE category = ?'
  )
    .bind(target.name)
    .first<{ count: number }>();

  const itemCount = Number(countRow?.count ?? 0);
  const nextCategories = categories.filter((cat) => cat.id !== id);

  if (itemCount === 0) {
    await setBucketCategories(c.env.DB, nextCategories);
    return c.json({
      ok: true,
      id,
      deletedName: target.name,
      categories: nextCategories,
      mode: 'empty',
      movedTo: null
    });
  }

  if (!parsed.data.mode) {
    return c.json(
      {
        error: '该主体下还有子条目，请选择迁移或连同删除',
        itemCount
      },
      409
    );
  }

  if (parsed.data.mode === 'move') {
    const targetCat = nextCategories.find((cat) => cat.id === parsed.data.targetCategoryId);
    if (!targetCat) {
      return c.json({ error: '请选择有效的目标主体' }, 400);
    }

    await c.env.DB.batch([
      buildSetBucketCategoriesStmt(c.env.DB, nextCategories),
      c.env.DB.prepare('UPDATE bucket_items SET category = ? WHERE category = ?').bind(
        targetCat.name,
        target.name
      )
    ]);

    return c.json({
      ok: true,
      id,
      deletedName: target.name,
      categories: nextCategories,
      mode: 'move',
      movedTo: targetCat.name
    });
  }

  await c.env.DB.batch([
    buildSetBucketCategoriesStmt(c.env.DB, nextCategories),
    c.env.DB.prepare('DELETE FROM bucket_items WHERE category = ?').bind(target.name)
  ]);

  return c.json({
    ok: true,
    id,
    deletedName: target.name,
    categories: nextCategories,
    mode: 'delete_items',
    movedTo: null
  });
});

// POST /api/bucket - 新增情侣清单子条目
bucketRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = createBucketSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '清单内容格式不正确' }, 400);
  }

  const categories = await getBucketCategories(c.env.DB);
  if (!categories.some((cat) => cat.name === parsed.data.category)) {
    return c.json({ error: '所选清单主体不存在，请先创建或重新选择' }, 400);
  }

  const id = `b-${crypto.randomUUID()}`;
  const now = Date.now();

  await c.env.DB.prepare(
    `INSERT INTO bucket_items (id, category, title, done, done_date, media_id, created_by, created_at)
     VALUES (?, ?, ?, 0, NULL, NULL, ?, ?)`
  )
    .bind(id, parsed.data.category, parsed.data.title, user.id, now)
    .run();

  return c.json(
    mapRow({
      id,
      category: parsed.data.category,
      title: parsed.data.title,
      done: 0,
      done_date: null,
      media_id: null,
      created_by: user.id,
      created_at: now
    }),
    201
  );
});

// PATCH /api/bucket/:id/toggle - 勾选/取消打卡，打卡完成时异步微信推送
bucketRoutes.patch('/:id/toggle', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id, category, title, done, done_date, media_id, created_by, created_at
     FROM bucket_items WHERE id = ?`
  )
    .bind(id)
    .first<BucketRow>();

  if (!existing) {
    return c.json({ error: '未找到该清单项' }, 404);
  }

  const nextDone = existing.done === 1 ? 0 : 1;
  const doneDate = nextDone === 1 ? new Date().toISOString().slice(0, 10) : null;

  await c.env.DB.prepare('UPDATE bucket_items SET done = ?, done_date = ? WHERE id = ?')
    .bind(nextDone, doneDate, id)
    .run();

  if (nextDone === 1) {
    c.executionCtx.waitUntil(
      sendWechatPush(c.env, {
        eventType: 'bucket',
        actorId: user.id,
        message: `打卡完成了情侣清单：「${existing.title}」 🎉`
      })
    );
  }

  return c.json(
    mapRow({
      ...existing,
      done: nextDone,
      done_date: doneDate
    })
  );
});

// PATCH /api/bucket/:id - 编辑清单子条目（内容或所属主体）
bucketRoutes.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateBucketSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '修改内容格式不正确' }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, category, title, done, done_date, media_id, created_by, created_at
     FROM bucket_items WHERE id = ?`
  )
    .bind(id)
    .first<BucketRow>();

  if (!existing) {
    return c.json({ error: '未找到该清单项' }, 404);
  }

  if (parsed.data.category !== undefined) {
    const categories = await getBucketCategories(c.env.DB);
    if (!categories.some((cat) => cat.name === parsed.data.category)) {
      return c.json({ error: '所选清单主体不存在' }, 400);
    }
  }

  const nextTitle = parsed.data.title ?? existing.title;
  const nextCategory = parsed.data.category ?? existing.category;

  await c.env.DB.prepare('UPDATE bucket_items SET title = ?, category = ? WHERE id = ?')
    .bind(nextTitle, nextCategory, id)
    .run();

  return c.json(
    mapRow({
      ...existing,
      title: nextTitle,
      category: nextCategory
    })
  );
});

// DELETE /api/bucket/:id - 删除清单项
bucketRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id FROM bucket_items WHERE id = ?')
    .bind(id)
    .first<{ id: string }>();

  if (!existing) {
    return c.json({ error: '未找到该清单项' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM bucket_items WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});
