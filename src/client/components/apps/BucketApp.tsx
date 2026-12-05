import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BucketSkeleton, ErrorRetryCard } from '../Skeletons';
import type { BucketCategoryItem, BucketItem } from '../../types';

interface BucketAppProps {
  isDark: boolean;
  showToast: (msg: string) => void;
}

interface BucketListResponse {
  categories: BucketCategoryItem[];
  items: BucketItem[];
}

interface CategoryMutationResponse {
  category?: BucketCategoryItem;
  categories: BucketCategoryItem[];
  oldName?: string;
  newName?: string;
}

interface CategoryDeleteResponse {
  ok: boolean;
  id: string;
  deletedName: string;
  categories: BucketCategoryItem[];
  mode: 'empty' | 'move' | 'delete_items';
  movedTo: string | null;
}

interface BucketAddFormProps {
  categories: BucketCategoryItem[];
  selectedCategory: string;
  onSelectCategory: (name: string) => void;
  onSubmitItem: (category: string, title: string) => Promise<boolean>;
  selectStyle: string;
  inputStyle: string;
  muted: string;
}

const BucketAddForm = memo(function BucketAddForm({
  categories,
  selectedCategory,
  onSelectCategory,
  onSubmitItem,
  selectStyle,
  inputStyle,
  muted
}: BucketAddFormProps) {
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !selectedCategory || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onSubmitItem(selectedCategory, trimmed);
      if (ok) {
        setTitle('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap gap-2">
      <div className="relative inline-flex items-center shrink-0">
        <select
          value={selectedCategory}
          onChange={(e) => onSelectCategory(e.target.value)}
          aria-label="选择清单类别"
          className={`appearance-none text-xs pl-3.5 pr-8 py-2 rounded-full border outline-none cursor-pointer transition-colors ${selectStyle}`}
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`w-3.5 h-3.5 pointer-events-none absolute right-2.5 ${muted}`}
          aria-hidden="true"
        />
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="写下一个想一起做的事…"
        maxLength={120}
        className={`flex-1 min-w-[160px] text-xs px-3.5 py-2 rounded-full border outline-none ${inputStyle}`}
      />
      <button
        type="submit"
        disabled={submitting || !title.trim() || !selectedCategory}
        className="px-4 py-2 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60 shadow-xs"
      >
        添加
      </button>
    </form>
  );
});

export const BucketApp = memo(function BucketApp({ isDark, showToast }: BucketAppProps) {
  const [categories, setCategories] = useState<BucketCategoryItem[]>([]);
  const [items, setItems] = useState<BucketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('全部');
  const [newCat, setNewCat] = useState<string>('');
  const [rippleId, setRippleId] = useState<string | null>(null);

  // 清单主体管理状态
  const [managingCats, setManagingCats] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [savingCatId, setSavingCatId] = useState<string | null>(null);
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);
  const [moveTargetCatId, setMoveTargetCatId] = useState<string>('');
  const [busyDeleteCatId, setBusyDeleteCatId] = useState<string | null>(null);
  const [reorderingCatId, setReorderingCatId] = useState<string | null>(null);

  // 子条目内联编辑与删除确认状态
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemTitle, setEditItemTitle] = useState('');
  const [editItemCat, setEditItemCat] = useState('');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  const muted = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const cardStyle = isDark ? 'journal-card-dark' : 'journal-card-light';
  const inputStyle = isDark
    ? 'bg-[#22101B]/75 border-pink-200/18 text-[#FFF1F6] placeholder:text-pink-200/40'
    : 'bg-[#FFF5F0]/90 border-[#F2C7D6] text-[#3D2430] placeholder:text-[#9D7B8A]';
  const selectStyle = isDark
    ? 'bg-[#22101B]/85 border-pink-200/24 text-[#FFF1F6] hover:border-pink-300/40 focus:border-rose-400'
    : 'bg-[#FFF5F0] border-[#E8B8C8] text-[#3D2430] hover:border-rose-300 focus:border-rose-400 shadow-2xs';

  const loadBucket = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<BucketListResponse>('/api/bucket');
      setCategories(res.categories);
      setItems(res.items);
      setNewCat((prev) => {
        if (prev && res.categories.some((c) => c.name === prev)) return prev;
        return res.categories[0]?.name ?? '';
      });
      setCategory((prev) => {
        if (prev === '全部') return prev;
        return res.categories.some((c) => c.name === prev) ? prev : '全部';
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载情侣清单失败';
      setLoadError(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBucket();
  }, [loadBucket]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    if (category === '全部') return items;
    return items.filter((item) => item.category === category);
  }, [items, category]);

  const viewCompletedCount = useMemo(
    () => filtered.filter((i) => i.done).length,
    [filtered]
  );
  const viewPct = filtered.length ? Math.round((viewCompletedCount / filtered.length) * 100) : 0;

  const toggleItem = async (item: BucketItem) => {
    if (editingItemId === item.id) return;
    try {
      const updated = await apiFetch<BucketItem>(`/api/bucket/${item.id}/toggle`, {
        method: 'PATCH'
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
      if (updated.done) {
        setRippleId(item.id);
        window.setTimeout(() => setRippleId(null), 600);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(15);
          } catch {
            // ignore vibration errors
          }
        }
        showToast('打卡完成！已记录完成日期并通知 TA 🎉');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新打卡状态失败');
    }
  };

  const handleAddItem = useCallback(
    async (targetCat: string, trimmedTitle: string): Promise<boolean> => {
      try {
        const created = await apiFetch<BucketItem>('/api/bucket', {
          method: 'POST',
          body: JSON.stringify({
            category: targetCat,
            title: trimmedTitle
          })
        });
        setItems((prev) => [created, ...prev]);
        showToast('已加入情侣清单');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : '添加失败');
        return false;
      }
    },
    [showToast]
  );

  const startEditItem = (e: React.MouseEvent, item: BucketItem) => {
    e.stopPropagation();
    setConfirmDeleteItemId(null);
    setEditingItemId(item.id);
    setEditItemTitle(item.title);
    setEditItemCat(item.category);
  };

  const cancelEditItem = () => {
    setEditingItemId(null);
    setEditItemTitle('');
    setEditItemCat('');
  };

  const handleSaveItemEdit = async (e: React.FormEvent, item: BucketItem) => {
    e.preventDefault();
    const trimmed = editItemTitle.trim();
    if (!trimmed || !editItemCat || savingItemId) return;
    if (trimmed === item.title && editItemCat === item.category) {
      cancelEditItem();
      return;
    }

    setSavingItemId(item.id);
    try {
      const updated = await apiFetch<BucketItem>(`/api/bucket/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: trimmed,
          category: editItemCat
        })
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
      cancelEditItem();
      showToast('已更新清单条目');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新条目失败');
    } finally {
      setSavingItemId(null);
    }
  };

  const handleConfirmDeleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (deletingItemId) return;
    setDeletingItemId(id);
    try {
      await apiFetch(`/api/bucket/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteItemId(null);
      if (editingItemId === id) {
        cancelEditItem();
      }
      showToast('已从清单移除');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败');
    } finally {
      setDeletingItemId(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name || creatingCat) return;
    setCreatingCat(true);
    try {
      const res = await apiFetch<CategoryMutationResponse>('/api/bucket/categories', {
        method: 'POST',
        body: JSON.stringify({ name })
      });
      setCategories(res.categories);
      setNewCatName('');
      if (!newCat || !res.categories.some((c) => c.name === newCat)) {
        setNewCat(res.category?.name ?? res.categories[0]?.name ?? '');
      }
      showToast(`已新建类别「${name}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新建类别失败');
    } finally {
      setCreatingCat(false);
    }
  };

  const startEditCategory = (cat: BucketCategoryItem) => {
    setDeletingCatId(null);
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
  };

  const cancelEditCategory = () => {
    setEditingCatId(null);
    setEditCatName('');
  };

  const handleSaveCategory = async (e: React.FormEvent, cat: BucketCategoryItem) => {
    e.preventDefault();
    const nextName = editCatName.trim();
    if (!nextName || savingCatId) return;
    if (nextName === cat.name) {
      cancelEditCategory();
      return;
    }

    setSavingCatId(cat.id);
    try {
      const res = await apiFetch<CategoryMutationResponse>(`/api/bucket/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: nextName })
      });
      const oldName = res.oldName ?? cat.name;
      const resolvedNewName = res.newName ?? nextName;

      setCategories(res.categories);
      setItems((prev) =>
        prev.map((item) =>
          item.category === oldName ? { ...item, category: resolvedNewName } : item
        )
      );
      if (category === oldName) setCategory(resolvedNewName);
      if (newCat === oldName) setNewCat(resolvedNewName);
      if (editItemCat === oldName) setEditItemCat(resolvedNewName);

      cancelEditCategory();
      showToast(`已重命名类别为「${resolvedNewName}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '重命名类别失败');
    } finally {
      setSavingCatId(null);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length || reorderingCatId) return;

    const current = categories[index];
    const nextList = [...categories];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);

    setReorderingCatId(current.id);
    try {
      const res = await apiFetch<{ categories: BucketCategoryItem[] }>(
        '/api/bucket/categories/reorder',
        {
          method: 'PATCH',
          body: JSON.stringify({ ids: nextList.map((c) => c.id) })
        }
      );
      setCategories(res.categories);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '调整顺序失败');
    } finally {
      setReorderingCatId(null);
    }
  };

  const startDeleteCategory = (cat: BucketCategoryItem) => {
    setEditingCatId(null);
    setDeletingCatId(cat.id);
    const firstOther = categories.find((c) => c.id !== cat.id);
    setMoveTargetCatId(firstOther?.id ?? '');
  };

  const handleDeleteCategory = async (
    cat: BucketCategoryItem,
    mode?: 'move' | 'delete_items'
  ) => {
    if (busyDeleteCatId) return;
    setBusyDeleteCatId(cat.id);
    try {
      const payload =
        mode === 'move'
          ? { mode: 'move', targetCategoryId: moveTargetCatId }
          : mode === 'delete_items'
            ? { mode: 'delete_items' }
            : {};

      const res = await apiFetch<CategoryDeleteResponse>(`/api/bucket/categories/${cat.id}`, {
        method: 'DELETE',
        body: JSON.stringify(payload)
      });

      setCategories(res.categories);
      if (res.mode === 'move' && res.movedTo) {
        setItems((prev) =>
          prev.map((item) =>
            item.category === res.deletedName ? { ...item, category: res.movedTo! } : item
          )
        );
        if (editItemCat === res.deletedName) {
          setEditItemCat(res.movedTo);
        }
        showToast(`已删除「${res.deletedName}」，条目已迁移至「${res.movedTo}」`);
      } else if (res.mode === 'delete_items') {
        const deletedIds = new Set(
          items.filter((item) => item.category === res.deletedName).map((item) => item.id)
        );
        setItems((prev) => prev.filter((item) => item.category !== res.deletedName));
        if (editingItemId && deletedIds.has(editingItemId)) {
          cancelEditItem();
        }
        showToast(`已删除类别「${res.deletedName}」及其子条目`);
      } else {
        showToast(`已删除类别「${res.deletedName}」`);
      }

      if (category === res.deletedName) {
        setCategory('全部');
      }
      if (newCat === res.deletedName || !res.categories.some((c) => c.name === newCat)) {
        setNewCat(res.categories[0]?.name ?? '');
      }
      setDeletingCatId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除类别失败');
    } finally {
      setBusyDeleteCatId(null);
    }
  };

  return (
    <div className="space-y-4 pt-1">
      <div className={`rounded-[22px] border p-4 relative overflow-visible ${cardStyle}`}>
        <span
          className="washi-tape washi-mint washi-gingham !w-14 !h-2.5 !px-0 !-top-1.5 !rotate-0"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-journal-display font-bold">
            {category === '全部' ? '✿ 共同完成进度' : `✿ ${category} · 完成进度`}
          </span>
          <span className="font-bold text-rose-500 tabular-nums">
            已完成 {viewCompletedCount} / {filtered.length} ({viewPct}%)
          </span>
        </div>
        <div
          className={`w-full h-2.5 rounded-full overflow-hidden border ${
            isDark ? 'bg-[#22101B]/80 border-pink-200/15' : 'bg-[#F5E1E8]/85 border-[#ECC8D5]'
          }`}
        >
          <div
            style={{ width: `${viewPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#F43F5E] to-[#EC4899] transition-all duration-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('全部')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
              category === '全部'
                ? 'bg-rose-500 text-white shadow-sm'
                : isDark
                  ? 'bg-white/8 text-pink-200/75'
                  : 'bg-white/80 text-slate-600 border border-rose-100'
            }`}
          >
            全部{items.length > 0 ? ` (${items.length})` : ''}
          </button>
          {categories.map((cat) => {
            const count = categoryCounts.get(cat.name) ?? 0;
            const active = category === cat.name;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.name);
                  setNewCat(cat.name);
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  active
                    ? 'bg-rose-500 text-white shadow-sm'
                    : isDark
                      ? 'bg-white/8 text-pink-200/75'
                      : 'bg-white/80 text-slate-600 border border-rose-100'
                }`}
              >
                {cat.name}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setManagingCats((v) => !v);
            setEditingCatId(null);
            setDeletingCatId(null);
          }}
          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border transition-colors shrink-0 ${
            managingCats
              ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
              : isDark
                ? 'border-pink-200/20 text-pink-200 hover:bg-white/10'
                : 'border-rose-200 bg-white/80 text-rose-600 hover:bg-rose-50'
          }`}
        >
          {managingCats ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>完成编辑</span>
            </>
          ) : (
            <>
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>编辑类别</span>
            </>
          )}
        </button>
      </div>

      {managingCats && (
        <div className={`rounded-[22px] border p-4 space-y-3 animate-fade-in ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold">编辑清单类别</h3>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                自由新建、重命名、调整顺序或删除清单类别
              </p>
            </div>
            <span className={`text-[11px] tabular-nums ${muted}`}>
              {categories.length} / 30
            </span>
          </div>

          <form onSubmit={handleCreateCategory} className="flex gap-2">
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="输入新类别名称（如：一起看的电影）…"
              maxLength={24}
              className={`flex-1 min-w-0 text-xs px-3.5 py-2 rounded-full border outline-none ${inputStyle}`}
            />
            <button
              type="submit"
              disabled={creatingCat || !newCatName.trim()}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-rose-500 text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增类别</span>
            </button>
          </form>

          {categories.length === 0 ? (
            <div className={`text-xs py-3 text-center ${muted}`}>
              当前还没有清单类别，在上方输入框添加一个吧 ✨
            </div>
          ) : (
            <div className="space-y-2">
              {categories.map((cat, idx) => {
                const count = categoryCounts.get(cat.name) ?? 0;
                const isEditingThis = editingCatId === cat.id;
                const isDeletingThis = deletingCatId === cat.id;
                const otherCats = categories.filter((c) => c.id !== cat.id);

                return (
                  <div
                    key={cat.id}
                    className={`rounded-2xl border px-3 py-2.5 space-y-2 ${
                      isDark
                        ? 'bg-black/20 border-pink-200/12'
                        : 'bg-rose-50/45 border-rose-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || reorderingCatId !== null}
                            onClick={() => void handleMoveCategory(idx, -1)}
                            className={`p-0.5 rounded hover:text-rose-500 disabled:opacity-25 transition ${muted}`}
                            title="上移"
                          >
                            <ChevronUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === categories.length - 1 || reorderingCatId !== null}
                            onClick={() => void handleMoveCategory(idx, 1)}
                            className={`p-0.5 rounded hover:text-rose-500 disabled:opacity-25 transition ${muted}`}
                            title="下移"
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>

                        {isEditingThis ? (
                          <form
                            onSubmit={(e) => void handleSaveCategory(e, cat)}
                            className="flex items-center gap-1.5 flex-1 min-w-0"
                          >
                            <input
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelEditCategory();
                                }
                              }}
                              maxLength={24}
                              autoFocus
                              className={`flex-1 min-w-0 text-xs px-2.5 py-1 rounded-full border outline-none ${inputStyle}`}
                            />
                            <button
                              type="submit"
                              disabled={savingCatId === cat.id || !editCatName.trim()}
                              className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-medium disabled:opacity-60 shrink-0"
                            >
                              {savingCatId === cat.id ? '保存中' : '保存'}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditCategory}
                              className={`px-2 py-1 rounded-full text-[11px] shrink-0 ${
                                isDark ? 'bg-white/10 text-pink-100' : 'bg-white text-slate-600 border border-rose-200'
                              }`}
                            >
                              取消
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-medium truncate">{cat.name}</span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                                isDark ? 'bg-white/10 text-pink-200/80' : 'bg-white text-rose-500 border border-rose-100'
                              }`}
                            >
                              {count} 项
                            </span>
                          </div>
                        )}
                      </div>

                      {!isEditingThis && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className={`p-1.5 rounded-full hover:text-rose-500 transition ${muted}`}
                            title="重命名类别"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isDeletingThis ? setDeletingCatId(null) : startDeleteCategory(cat)
                            }
                            className={`p-1.5 rounded-full hover:text-rose-500 transition ${
                              isDeletingThis ? 'text-rose-500' : muted
                            }`}
                            title="删除类别"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isDeletingThis && (
                      <div
                        className={`rounded-xl border p-2.5 text-xs space-y-2 ${
                          isDark
                            ? 'bg-rose-500/10 border-rose-400/25'
                            : 'bg-white border-rose-200'
                        }`}
                      >
                        {count === 0 ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>确认删除空类别「{cat.name}」？</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyDeleteCatId === cat.id}
                                onClick={() => void handleDeleteCategory(cat)}
                                className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-medium disabled:opacity-60"
                              >
                                {busyDeleteCatId === cat.id ? '删除中…' : '确认删除'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCatId(null)}
                                className={`px-2.5 py-1 rounded-full text-[11px] ${
                                  isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-50 text-slate-600'
                                }`}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="font-medium text-rose-500">
                              该类别下有 {count} 个子条目：
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {otherCats.length > 0 && (
                                <>
                                  <div className="relative inline-flex items-center">
                                    <select
                                      value={moveTargetCatId}
                                      onChange={(e) => setMoveTargetCatId(e.target.value)}
                                      aria-label="迁移目标类别"
                                      className={`appearance-none text-[11px] pl-3 pr-7 py-1 rounded-full border outline-none cursor-pointer transition-colors ${selectStyle}`}
                                    >
                                      {otherCats.map((other) => (
                                        <option key={other.id} value={other.id}>
                                          迁移到：{other.name}
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown
                                      className={`w-3 h-3 pointer-events-none absolute right-2 ${muted}`}
                                      aria-hidden="true"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busyDeleteCatId === cat.id || !moveTargetCatId}
                                    onClick={() => void handleDeleteCategory(cat, 'move')}
                                    className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-medium disabled:opacity-60"
                                  >
                                    迁移并删除
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                disabled={busyDeleteCatId === cat.id}
                                onClick={() => void handleDeleteCategory(cat, 'delete_items')}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border disabled:opacity-60 ${
                                  isDark
                                    ? 'border-rose-400/40 text-rose-300 hover:bg-rose-500/20'
                                    : 'border-rose-300 text-rose-600 hover:bg-rose-50'
                                }`}
                              >
                                连同条目删除
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCatId(null)}
                                className={`px-2.5 py-1 rounded-full text-[11px] ${
                                  isDark ? 'bg-white/10 text-pink-100' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {categories.length === 0 ? (
        <div
          className={`rounded-[20px] border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${cardStyle}`}
        >
          <span className={muted}>当前还没有清单类别，请先创建一个类别再添加愿望条目</span>
          <button
            type="button"
            onClick={() => setManagingCats(true)}
            className="px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold active:scale-95 transition-transform"
          >
            先去新建一个清单类别
          </button>
        </div>
      ) : (
        <BucketAddForm
          categories={categories}
          selectedCategory={newCat}
          onSelectCategory={setNewCat}
          onSubmitItem={handleAddItem}
          selectStyle={selectStyle}
          inputStyle={inputStyle}
          muted={muted}
        />
      )}

      {loading ? (
        <BucketSkeleton isDark={isDark} />
      ) : loadError ? (
        <ErrorRetryCard message={loadError} onRetry={() => void loadBucket()} isDark={isDark} />
      ) : filtered.length === 0 ? (
        <div className={`rounded-[22px] border p-8 text-center text-xs ${cardStyle} ${muted}`}>
          这个分类下还没有愿望，快写下第一个想一起完成的小目标吧 🌸
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => {
            const isEditing = editingItemId === item.id;
            const isConfirmingDelete = confirmDeleteItemId === item.id;

            if (isEditing) {
              const unchanged =
                editItemTitle.trim() === item.title && editItemCat === item.category;

              return (
                <form
                  key={item.id}
                  onSubmit={(e) => void handleSaveItemEdit(e, item)}
                  onClick={(e) => e.stopPropagation()}
                  className={`w-full rounded-[18px] border px-3.5 py-3 space-y-2.5 animate-fade-in ${cardStyle}`}
                >
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <div className="relative inline-flex items-center shrink-0">
                      <select
                        value={editItemCat}
                        onChange={(e) => setEditItemCat(e.target.value)}
                        aria-label="修改清单类别"
                        className={`appearance-none text-xs pl-3.5 pr-8 py-1.5 rounded-full border outline-none cursor-pointer transition-colors ${selectStyle}`}
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className={`w-3.5 h-3.5 pointer-events-none absolute right-2.5 ${muted}`}
                        aria-hidden="true"
                      />
                    </div>
                    <input
                      value={editItemTitle}
                      onChange={(e) => setEditItemTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          cancelEditItem();
                        }
                      }}
                      placeholder="输入条目内容…"
                      maxLength={120}
                      autoFocus
                      className={`flex-1 min-w-[160px] text-xs px-3 py-1.5 rounded-full border outline-none ${inputStyle}`}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={cancelEditItem}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium ${
                        isDark
                          ? 'bg-white/10 text-pink-100 hover:bg-white/15'
                          : 'bg-rose-50 text-slate-600 hover:bg-rose-100'
                      }`}
                    >
                      <X className="w-3 h-3" />
                      <span>取消</span>
                    </button>
                    <button
                      type="submit"
                      disabled={savingItemId === item.id || !editItemTitle.trim() || unchanged}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500 text-white text-[11px] font-semibold disabled:opacity-55"
                    >
                      <Check className="w-3 h-3" />
                      <span>{savingItemId === item.id ? '保存中…' : '保存'}</span>
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={item.id}
                onClick={() => void toggleItem(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void toggleItem(item);
                  }
                }}
                className={`bucket-row-opt w-full rounded-[18px] border border-dashed px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors active:scale-[0.99] cursor-pointer group ${cardStyle}`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative flex items-center justify-center shrink-0">
                    {rippleId === item.id && (
                      <span className="absolute inset-0 rounded-full bg-rose-400/50 animate-pink-ripple pointer-events-none" />
                    )}
                    {item.done ? (
                      <CheckCircle2 className="w-5 h-5 text-rose-500 fill-rose-500/15 relative z-10" />
                    ) : (
                      <span
                        className={`w-[18px] h-[18px] rounded-full border-2 inline-block relative z-10 transition-colors group-hover:border-rose-400 ${
                          isDark ? 'border-pink-300/45' : 'border-rose-300'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-medium break-words ${
                        item.done ? 'line-through opacity-55' : ''
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${muted}`}>
                      {item.category}
                      {item.doneDate && ` · 打卡于 ${item.doneDate}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.done && !isConfirmingDelete && (
                    <span className="stamp-badge text-[10px] px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-500 font-bold">
                      已达成
                    </span>
                  )}

                  {isConfirmingDelete ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={deletingItemId === item.id}
                        onClick={(e) => void handleConfirmDeleteItem(e, item.id)}
                        className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-medium disabled:opacity-60"
                      >
                        {deletingItemId === item.id ? '删除中' : '确认删除'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteItemId(null);
                        }}
                        className={`px-2 py-1 rounded-full text-[11px] ${
                          isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-50 text-slate-600'
                        }`}
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={(e) => startEditItem(e, item)}
                        aria-label={`编辑 ${item.title}`}
                        className={`p-1.5 rounded-full opacity-80 hover:opacity-100 hover:bg-rose-500/12 hover:text-rose-500 transition ${
                          isDark ? 'text-pink-200/85' : 'text-[#7D5C6B]'
                        }`}
                        title="编辑清单项"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteItemId(item.id);
                        }}
                        aria-label={`删除 ${item.title}`}
                        className={`p-1.5 rounded-full opacity-80 hover:opacity-100 hover:bg-rose-500/12 hover:text-rose-500 transition ${
                          isDark ? 'text-pink-200/85' : 'text-[#7D5C6B]'
                        }`}
                        title="删除清单项"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
