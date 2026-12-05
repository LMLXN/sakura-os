import { memo, useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { ErrorRetryCard, TimelineSkeleton } from '../Skeletons';
import type { TimelineItem, UserId, UserProfile } from '../../types';

interface TimelineAppProps {
  users: Record<UserId, UserProfile>;
  isDark: boolean;
  showToast: (msg: string) => void;
}

export const TimelineApp = memo(function TimelineApp({ users, isDark, showToast }: TimelineAppProps) {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [tag, setTag] = useState('特别时刻');

  const cardStyle = isDark ? 'journal-card-dark' : 'journal-card-light';
  const muted = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ items: TimelineItem[] }>('/api/timeline');
      setItems(res.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载时间轴失败';
      setLoadError(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadTimeline();
  }, [loadTimeline]);

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await apiFetch<TimelineItem>('/api/timeline', {
        method: 'POST',
        body: JSON.stringify({
          eventDate,
          title: title.trim(),
          description: description.trim(),
          tag: tag.trim() || '特别时刻'
        })
      });
      setItems((prev) =>
        [created, ...prev].sort((a, b) =>
          b.eventDate.localeCompare(a.eventDate) || b.createdAt - a.createdAt
        )
      );
      setTitle('');
      setDescription('');
      setAdding(false);
      showToast('新节点已保存到恋爱时间轴');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/timeline/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast('已删除时间轴节点');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className={`text-xs ${muted}`}>按时间串联我们走过的每一个重要节点</p>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 active:scale-95 transition-transform"
        >
          <Plus className="w-3.5 h-3.5" />
          {adding ? '收起' : '记录新节点'}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAddMilestone}
          className={`rounded-[22px] border p-4 space-y-3 animate-fade-in ${cardStyle}`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="节点标题（如：第一次一起看雪）"
              maxLength={80}
              required
              className={`text-xs px-3 py-2 rounded-xl border outline-none ${
                isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
              }`}
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
                className={`flex-1 text-xs px-3 py-2 rounded-xl border outline-none tabular-nums ${
                  isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
                }`}
              />
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="标签"
                maxLength={24}
                className={`w-24 text-xs px-3 py-2 rounded-xl border outline-none ${
                  isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
                }`}
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="补充一点当天的细节…"
            maxLength={1000}
            className={`w-full text-xs p-3 rounded-xl border outline-none resize-none ${
              isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
            }`}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {submitting ? '保存中…' : '保存到时间轴'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TimelineSkeleton isDark={isDark} />
      ) : loadError ? (
        <ErrorRetryCard message={loadError} onRetry={() => void loadTimeline()} isDark={isDark} />
      ) : items.length === 0 ? (
        <div className={`rounded-[22px] border p-8 text-center text-xs ${cardStyle} ${muted}`}>
          时间轴还没有记录，点击右上角「记录新节点」写下你们的第一个故事起点吧 ✨
        </div>
      ) : (
        <div className="relative pl-5 pt-1 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-3 before:bottom-3 before:border-l-2 before:border-dashed before:border-rose-300/75 dark:before:border-pink-300/30">
          {items.map((item, idx) => {
            const showMonthBadge = idx === 0 || items[idx - 1].monthGroup !== item.monthGroup;
            return (
              <div key={item.id} className="relative">
                <span className="absolute -left-[20px] top-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-rose-200/60 dark:ring-rose-500/25" />

                {showMonthBadge && (
                  <div className="mb-2.5 sticky top-0 z-10">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-dashed ${
                        isDark
                          ? 'bg-[#3B182C]/92 border-rose-400/35 text-pink-200'
                          : 'bg-rose-100/95 border-rose-300/80 text-rose-600'
                      }`}
                    >
                      {item.monthGroup}
                    </span>
                  </div>
                )}

                <div className={`rounded-[22px] border p-4 group relative overflow-visible ${cardStyle}`}>
                  <span
                    className={`washi-tape ${
                      idx % 2 === 0 ? 'washi-sakura washi-dots' : 'washi-peach washi-gingham'
                    } !w-12 !h-2.5 !px-0 !-top-1.5`}
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="font-journal-display text-sm font-bold">{item.title}</h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-medium border border-dashed ${
                          isDark
                            ? 'bg-white/10 border-pink-200/25 text-pink-200'
                            : 'bg-[#FFF2EC] border-[#F4CEDB] text-rose-600'
                        }`}
                      >
                        {item.tag}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`删除节点 ${item.title}`}
                        className={`p-1.5 rounded-full opacity-80 hover:opacity-100 hover:bg-rose-500/12 hover:text-rose-500 transition ${
                          isDark ? 'text-pink-200/85' : 'text-[#7D5C6B]'
                        }`}
                        title="删除节点"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className={`text-xs leading-relaxed whitespace-pre-wrap ${muted}`}>
                    {item.description}
                  </p>
                  <div
                    className={`mt-3 pt-2 border-t border-dashed flex items-center justify-between text-[10px] tabular-nums ${
                      isDark ? 'border-pink-200/15' : 'border-[#EFC3D3]'
                    } ${muted}`}
                  >
                    <span>{item.eventDate}</span>
                    <span>由 {users[item.author].name} 记录</span>
                  </div>
                </div>
              </div>
            );
          })}

          {items.length <= 3 && (
            <div className="relative pt-1">
              <span
                className={`absolute -left-[19px] top-4 w-3 h-3 rounded-full border-2 border-dashed ${
                  isDark
                    ? 'bg-[#281421] border-pink-300/45'
                    : 'bg-[#FFFBF6] border-rose-300'
                }`}
                aria-hidden="true"
              />
              <div
                className={`rounded-[20px] dashed-border-inner px-4 py-5 text-center space-y-1 ${
                  isDark ? 'bg-[#22101B]/45' : 'bg-[#FFF9F2]/85'
                }`}
              >
                <p className="font-journal-display text-xs font-bold text-[#DE2B54] dark:text-pink-200">
                  ✿ 故事手账还在继续书写中…
                </p>
                <p className={`text-[11px] leading-relaxed ${muted}`}>
                  点击右上角「记录新节点」，把下一次旅行、纪念日或心动瞬间贴进时间线
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
