import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import {
  type MomentWatermarkSource,
  type MomentsReadWatermark,
  type MomentsUserId,
  clampWatermarkToServerLatest,
  computeReadWatermarkFromMoments,
  countUnreadMoments,
  formatUnreadBadge,
  isMomentUnread,
  isWatermarkAtLeast,
  mergeMomentsWatermark,
  normalizeMomentsWatermark
} from './momentsUnread.ts';

function createTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE moments (
      id TEXT PRIMARY KEY,
      author TEXT NOT NULL CHECK (author IN ('A', 'B')),
      content TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      media_ids TEXT NOT NULL DEFAULT '[]',
      likes TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );
  `);
  return db;
}

function querySqlUnread(
  db: DatabaseSync,
  currentUser: MomentsUserId,
  watermark: MomentsReadWatermark | null
): number {
  const w = normalizeMomentsWatermark(watermark);
  if (w.seenIdsAtTimestamp.length === 0) {
    const row = db
      .prepare('SELECT COUNT(*) AS count FROM moments WHERE author != ? AND created_at >= ?')
      .get(currentUser, w.lastSeenAt) as { count: number };
    return Number(row.count);
  }
  const placeholders = w.seenIdsAtTimestamp.map(() => '?').join(',');
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM moments
       WHERE author != ?
         AND (created_at > ? OR (created_at = ? AND id NOT IN (${placeholders})))`
    )
    .get(currentUser, w.lastSeenAt, w.lastSeenAt, ...w.seenIdsAtTimestamp) as { count: number };
  return Number(row.count);
}

describe('momentsUnread domain logic', () => {
  it('never counts own posts as unread even without a saved watermark', () => {
    const moments: MomentWatermarkSource[] = [
      { id: 'm1', author: 'A', createdAt: 1000 },
      { id: 'm2', author: 'A', createdAt: 2000 }
    ];

    assert.equal(countUnreadMoments(moments, 'A', null), 0);
    assert.equal(countUnreadMoments(moments, 'B', null), 2);
  });

  it('counts only partner historical posts on first upgrade and clears to 0 after viewing', () => {
    const moments: MomentWatermarkSource[] = [
      { id: 'm1', author: 'A', createdAt: 1000 },
      { id: 'm2', author: 'B', createdAt: 1500 },
      { id: 'm3', author: 'A', createdAt: 2000 },
      { id: 'm4', author: 'B', createdAt: 2500 }
    ];

    // 未记录水位前：各自只统计对方历史动态（总计 4 条，但 B 仅未读 A 的 2 条，A 仅未读 B 的 2 条）
    assert.equal(countUnreadMoments(moments, 'B', null), 2);
    assert.equal(countUnreadMoments(moments, 'A', null), 2);

    // B 打开碎碎念并标记已读，不影响 A 的未读数
    const wmB = computeReadWatermarkFromMoments(moments, 'B');
    assert.deepEqual(wmB, { lastSeenAt: 2000, seenIdsAtTimestamp: ['m3'] });
    assert.equal(countUnreadMoments(moments, 'B', wmB), 0);
    assert.equal(countUnreadMoments(moments, 'A', null), 2);

    // B 自己再发一条新动态：B 未读保持 0，A 未读变为 3
    const afterBPosts: MomentWatermarkSource[] = [
      ...moments,
      { id: 'm5', author: 'B', createdAt: 3000 }
    ];
    assert.equal(countUnreadMoments(afterBPosts, 'B', wmB), 0);
    assert.equal(countUnreadMoments(afterBPosts, 'A', null), 3);

    // A 发一条新动态：B 未读变为 1，A 未读保持 3
    const afterAPosts: MomentWatermarkSource[] = [
      ...afterBPosts,
      { id: 'm6', author: 'A', createdAt: 4000 }
    ];
    assert.equal(countUnreadMoments(afterAPosts, 'B', wmB), 1);
    assert.equal(countUnreadMoments(afterAPosts, 'A', null), 3);
  });

  it('detects same-millisecond / same-second partner posts without missing any', () => {
    const initial: MomentWatermarkSource[] = [{ id: 'm1', author: 'A', createdAt: 5000 }];
    const wmB1 = computeReadWatermarkFromMoments(initial, 'B');
    assert.equal(countUnreadMoments(initial, 'B', wmB1), 0);

    // 同毫秒又发布 m2
    const withSameMs: MomentWatermarkSource[] = [
      { id: 'm1', author: 'A', createdAt: 5000 },
      { id: 'm2', author: 'A', createdAt: 5000 }
    ];
    assert.equal(isMomentUnread(withSameMs[0], 'B', wmB1), false);
    assert.equal(isMomentUnread(withSameMs[1], 'B', wmB1), true);
    assert.equal(countUnreadMoments(withSameMs, 'B', wmB1), 1);

    // 浏览后合并同时间戳已读 ID
    const wmB2 = mergeMomentsWatermark(wmB1, computeReadWatermarkFromMoments(withSameMs, 'B'));
    assert.deepEqual(wmB2, { lastSeenAt: 5000, seenIdsAtTimestamp: ['m1', 'm2'] });
    assert.equal(countUnreadMoments(withSameMs, 'B', wmB2), 0);
  });

  it('recomputes dynamically on deletion and never resurrects older read moments', () => {
    const moments: MomentWatermarkSource[] = [
      { id: 'm1', author: 'A', createdAt: 1000 },
      { id: 'm2', author: 'A', createdAt: 2000 },
      { id: 'm3', author: 'A', createdAt: 3000 }
    ];

    // B 读到 m2，此时 m3 未读（未读 = 1）
    const wmB = computeReadWatermarkFromMoments(moments.slice(0, 2), 'B');
    assert.equal(countUnreadMoments(moments, 'B', wmB), 1);

    // A 在 B 看到之前删除 m3 -> 未读自动归零
    const afterDeleteUnread = moments.filter((m) => m.id !== 'm3');
    assert.equal(countUnreadMoments(afterDeleteUnread, 'B', wmB), 0);

    // A 删除已被当作水位的 m2 -> B 的水位保持 2000，更早的 m1 不会重新变成未读
    const afterDeleteWatermark = afterDeleteUnread.filter((m) => m.id !== 'm2');
    assert.equal(countUnreadMoments(afterDeleteWatermark, 'B', wmB), 0);

    // 若随后收到旧游标写入，单调合并不会把水位回退到 1000
    const merged = mergeMomentsWatermark(
      wmB,
      computeReadWatermarkFromMoments(afterDeleteWatermark, 'B')
    );
    assert.deepEqual(merged, wmB);
  });

  it('clamps client watermark against server latest to defend against clock skew and in-flight posts', () => {
    const serverLatest: MomentsReadWatermark = {
      lastSeenAt: 5000,
      seenIdsAtTimestamp: ['m1', 'm2']
    };

    // 客户端时钟超前 1 小时发来未来时间戳 -> 钳制到服务端最新水位，不能吞掉未来新动态
    const futureClient: MomentsReadWatermark = {
      lastSeenAt: 5000 + 3_600_000,
      seenIdsAtTimestamp: ['fake']
    };
    assert.deepEqual(clampWatermarkToServerLatest(futureClient, serverLatest), serverLatest);

    // 客户端在 GET 时只看到同毫秒的 m1，随后 m2 到达 -> 仅保留 m1，不误标 m2 已读
    const partialSameMs: MomentsReadWatermark = {
      lastSeenAt: 5000,
      seenIdsAtTimestamp: ['m1']
    };
    assert.deepEqual(clampWatermarkToServerLatest(partialSameMs, serverLatest), {
      lastSeenAt: 5000,
      seenIdsAtTimestamp: ['m1']
    });

    // 客户端只看到了更早的水位 4000，期间有 5000 的新动态 -> 停在 4000，不吞掉 5000
    const earlierClient: MomentsReadWatermark = {
      lastSeenAt: 4000,
      seenIdsAtTimestamp: ['m0']
    };
    assert.deepEqual(clampWatermarkToServerLatest(earlierClient, serverLatest), earlierClient);
  });

  it('checks watermark coverage and formats badge counts accurately', () => {
    assert.equal(isWatermarkAtLeast({ lastSeenAt: 2000, seenIdsAtTimestamp: ['m2'] }, { lastSeenAt: 1000, seenIdsAtTimestamp: ['m1'] }), true);
    assert.equal(isWatermarkAtLeast({ lastSeenAt: 1000, seenIdsAtTimestamp: ['m1'] }, { lastSeenAt: 1000, seenIdsAtTimestamp: ['m1', 'm2'] }), false);
    assert.equal(isWatermarkAtLeast({ lastSeenAt: 1000, seenIdsAtTimestamp: ['m1', 'm2'] }, { lastSeenAt: 1000, seenIdsAtTimestamp: ['m2'] }), true);

    assert.equal(formatUnreadBadge(0), null);
    assert.equal(formatUnreadBadge(-3), null);
    assert.equal(formatUnreadBadge(Number.NaN), null);
    assert.equal(formatUnreadBadge(1), '1');
    assert.equal(formatUnreadBadge(99), '99');
    assert.equal(formatUnreadBadge(100), '99+');
    assert.equal(formatUnreadBadge(245), '99+');
  });

  it('matches D1 SQL unread query semantics across all edge cases', () => {
    const db = createTestDb();
    const insert = db.prepare(
      'INSERT INTO moments (id, author, content, created_at) VALUES (?, ?, ?, ?)'
    );

    const rows: MomentWatermarkSource[] = [
      { id: 'm1', author: 'A', createdAt: 1000 },
      { id: 'm2', author: 'B', createdAt: 1000 },
      { id: 'm3', author: 'A', createdAt: 2000 },
      { id: 'm4', author: 'A', createdAt: 2000 },
      { id: 'm5', author: 'B', createdAt: 3000 }
    ];
    for (const r of rows) {
      insert.run(r.id, r.author, 'note', r.createdAt);
    }

    const cases: Array<[MomentsUserId, MomentsReadWatermark | null]> = [
      ['A', null],
      ['B', null],
      ['B', { lastSeenAt: 0, seenIdsAtTimestamp: [] }],
      ['B', { lastSeenAt: 1000, seenIdsAtTimestamp: ['m1'] }],
      ['B', { lastSeenAt: 2000, seenIdsAtTimestamp: ['m3'] }],
      ['B', { lastSeenAt: 2000, seenIdsAtTimestamp: ['m3', 'm4'] }],
      ['A', { lastSeenAt: 3000, seenIdsAtTimestamp: ['m5'] }]
    ];

    for (const [user, wm] of cases) {
      assert.equal(
        querySqlUnread(db, user, wm),
        countUnreadMoments(rows, user, wm),
        `SQL vs JS mismatch for user=${user} wm=${JSON.stringify(wm)}`
      );
    }

    // 删除一条未读动态后复核 SQL 与 JS 一致
    db.prepare('DELETE FROM moments WHERE id = ?').run('m4');
    const remaining = rows.filter((r) => r.id !== 'm4');
    const wmSeenM3: MomentsReadWatermark = { lastSeenAt: 2000, seenIdsAtTimestamp: ['m3'] };
    assert.equal(querySqlUnread(db, 'B', wmSeenM3), 0);
    assert.equal(countUnreadMoments(remaining, 'B', wmSeenM3), 0);

    db.close();
  });
});
