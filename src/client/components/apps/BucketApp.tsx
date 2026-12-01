import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BucketSkeleton, ErrorRetryCard } from '../Skeletons';
import type { BucketCategory, BucketItem } from '../../types';

interface BucketAppProps {
  isDark: boolean;
  showToast: (msg: string) => void;
}

const FILTER_CATEGORIES: Array<'全部' | BucketCategory> = [
  '全部',
  '100件小事',
  '探店打卡',
  '旅行愿望'
];

export function BucketApp({ isDark, showToast }: BucketAppProps) {
  const [items, setItems] = useState<BucketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [category, setCategory] = useState<'全部' | BucketCategory>('全部');
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<BucketCategory>('100件小事');
  const [submitting, setSubmitting] = useState(false);
  const [rippleId, setRippleId] = useState<string | null>(null);

  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100 text-slate-800 shadow-sm';

  const loadBucket = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ items: BucketItem[] }>('/api/bucket');
      setItems(res.items);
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

  const completedCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((completedCount / items.length) * 100) : 0;

  const filtered = useMemo(() => {
    if (category === '全部') return items;
    return items.filter((item) => item.category === category);
  }, [items, category]);

  const toggleItem = async (item: BucketItem) => {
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

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await apiFetch<BucketItem>('/api/bucket', {
        method: 'POST',
        body: JSON.stringify({
          category: newCat,
          title: newTitle.trim()
        })
      });
      setItems((prev) => [created, ...prev]);
      setNewTitle('');
      showToast('已加入情侣清单');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '添加失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/bucket/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast('已从清单移除');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-[22px] border p-4 ${cardStyle}`}>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold">共同完成进度</span>
          <span className="font-bold text-rose-500 tabular-nums">
            已完成 {completedCount} / {items.length} ({pct}%)
          </span>
        </div>
        <div
          className={`w-full h-2.5 rounded-full overflow-hidden ${
            isDark ? 'bg-white/10' : 'bg-rose-100'
          }`}
        >
          <div
            style={{ width: `${pct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
              category === cat
                ? 'bg-rose-500 text-white shadow-sm'
                : isDark
                  ? 'bg-white/8 text-pink-200/75'
                  : 'bg-white/80 text-slate-600 border border-rose-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex flex-wrap sm:flex-nowrap gap-2">
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value as BucketCategory)}
          className={`text-xs px-3 py-2 rounded-full border outline-none ${
            isDark
              ? 'bg-[#2A1523] border-pink-200/15 text-pink-50'
              : 'bg-white border-rose-200 text-slate-700'
          }`}
        >
          <option value="100件小事">100件小事</option>
          <option value="探店打卡">探店打卡</option>
          <option value="旅行愿望">旅行愿望</option>
        </select>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="写下一个想一起做的事…"
          maxLength={120}
          className={`flex-1 min-w-[160px] text-xs px-3.5 py-2 rounded-full border outline-none ${
            isDark
              ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
              : 'bg-white border-rose-200 text-slate-800'
          }`}
        />
        <button
          type="submit"
          disabled={submitting || !newTitle.trim()}
          className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60"
        >
          添加
        </button>
      </form>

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
          {filtered.map((item) => (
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
              className={`w-full rounded-[18px] border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer group ${cardStyle}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex items-center justify-center shrink-0">
                  {rippleId === item.id && (
                    <span className="absolute inset-0 rounded-full bg-rose-400/50 animate-pink-ripple pointer-events-none" />
                  )}
                  {item.done ? (
                    <CheckCircle2 className="w-5 h-5 text-rose-500 fill-rose-500/15 relative z-10" />
                  ) : (
                    <Circle className="w-5 h-5 text-rose-300 relative z-10" />
                  )}
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-medium truncate ${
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
                {item.done && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-500 font-medium">
                    已达成
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => void handleDelete(e, item.id)}
                  className={`p-1 rounded-full opacity-45 hover:opacity-100 hover:text-rose-500 transition ${muted}`}
                  title="删除清单项"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
