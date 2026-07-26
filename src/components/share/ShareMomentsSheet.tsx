import { useState } from 'react';
import { X, Share2, Flame, MessageSquare, Users } from 'lucide-react';
import type { LearningStats } from '@/utils/learningStats';
import {
  buildMomentsPayload,
  buildMomentsShareText,
  shareToMoments,
  type ShareOutcome,
} from '@/services/share';

interface ShareMomentsSheetProps {
  stats: LearningStats;
  onClose: () => void;
}

const OUTCOME_MESSAGES: Record<ShareOutcome, string> = {
  shared: '已打开分享，去朋友圈发布吧 🎉',
  copied: '文案已复制，去微信朋友圈粘贴发布吧 📋',
  cancelled: '已取消分享',
  unsupported: '当前环境不支持分享，请手动复制文案',
};

export default function ShareMomentsSheet({ stats, onClose }: ShareMomentsSheetProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const caption = buildMomentsShareText(stats);

  const handleShare = async () => {
    setSharing(true);
    const outcome = await shareToMoments(buildMomentsPayload(stats));
    setStatus(OUTCOME_MESSAGES[outcome]);
    setSharing(false);
  };

  const metrics = [
    { icon: Flame, label: '连续天数', value: stats.streak, accent: 'text-danger' },
    { icon: MessageSquare, label: '对话句数', value: stats.messagesSent, accent: 'text-primary' },
    { icon: Users, label: '学习伙伴', value: stats.partnersCount, accent: 'text-accent' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="分享到朋友圈"
    >
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <div className="relative w-full max-w-[430px] bg-white dark:bg-dark-surface rounded-t-3xl shadow-float animate-fade-in pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-bold dark:text-white">分享到朋友圈</h2>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-card"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 pb-4">
          {/* Preview card — this is what the user is posting */}
          <div className="rounded-2xl gradient-primary p-5 text-white shadow-card">
            <div className="grid grid-cols-3 gap-2 mb-4">
              {metrics.map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.label} className="bg-white/15 rounded-xl py-3 text-center">
                    <Icon size={18} className="mx-auto mb-1 opacity-90" />
                    <div className="text-lg font-bold leading-none">{m.value}</div>
                    <div className="text-[10px] opacity-80 mt-1">{m.label}</div>
                  </div>
                );
              })}
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-line opacity-95">{caption}</p>
          </div>

          {status && (
            <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-3">{status}</p>
          )}

          <button
            onClick={handleShare}
            disabled={sharing}
            className="mt-4 w-full flex items-center justify-center gap-2 bg-primary text-white font-semibold rounded-2xl py-3.5 card-interactive disabled:opacity-60"
          >
            <Share2 size={18} />
            {sharing ? '正在分享…' : '分享到朋友圈'}
          </button>
        </div>
      </div>
    </div>
  );
}
