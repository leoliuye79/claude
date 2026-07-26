import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import Avatar from '@/components/common/Avatar';
import { ROLE_LABELS } from '@/types';
import { ChevronRight, Share2 } from 'lucide-react';
import { computeLearningStats } from '@/utils/learningStats';
import ShareMomentsSheet from '@/components/share/ShareMomentsSheet';

const SCENARIOS = [
  { title: '日常对话', desc: '练习日常英语交流', agentId: 'agent_friend_jake', emoji: '💬', gradient: 'from-primary to-primary-light' },
  { title: '面试准备', desc: '模拟英语面试场景', agentId: 'agent_coach_rachel', emoji: '💼', gradient: 'from-primary-dark to-primary' },
  { title: '旅行英语', desc: '学习旅行常用表达', agentId: 'agent_travel_sam', emoji: '✈️', gradient: 'from-accent to-accent-light' },
  { title: '商务邮件', desc: '练习专业邮件写作', agentId: 'agent_colleague_linda', emoji: '📧', gradient: 'from-primary to-accent' },
];

export default function DiscoverPage() {
  const agents = useStore((s) => s.agents);
  const createConversation = useStore((s) => s.createConversation);
  const conversations = useStore((s) => s.conversations);
  const messages = useStore((s) => s.messages);
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);

  const stats = useMemo(() => computeLearningStats(messages), [messages]);

  const handleStartScenario = (agentId: string) => {
    const existing = conversations.find((c) => c.agentId === agentId);
    if (existing) {
      navigate(`/chat/${existing.id}`);
    } else {
      const convId = createConversation(agentId);
      navigate(`/chat/${convId}`);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      <header className="px-5 pt-5 pb-3">
        <h1 className="text-xl font-bold tracking-tight">发现</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-2">
        <button
          onClick={() => setShareOpen(true)}
          className="w-full mb-6 rounded-2xl gradient-primary p-4 text-left text-white shadow-card card-interactive"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Share2 size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm mb-0.5">学习打卡</h3>
              <p className="text-xs opacity-85 leading-snug">
                {stats.streak > 1
                  ? `已连续练习 ${stats.streak} 天，分享到朋友圈`
                  : '记录你的进步，分享到朋友圈'}
              </p>
            </div>
            <ChevronRight size={18} className="opacity-80 shrink-0" />
          </div>
        </button>

        <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
          热门场景
        </h2>
        <div className="grid grid-cols-2 gap-3 mb-8">
          {SCENARIOS.map((s) => (
            <button
              key={s.agentId}
              onClick={() => handleStartScenario(s.agentId)}
              className="bg-white dark:bg-dark-card rounded-2xl p-4 text-left shadow-card hover:shadow-card-hover dark:hover:bg-dark-card transition-all card-interactive border border-gray-100/80 dark:border-dark-border/30"
            >
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${s.gradient} flex items-center justify-center text-lg mb-3`}>
                {s.emoji}
              </div>
              <h3 className="font-semibold text-sm mb-0.5 dark:text-white">{s.title}</h3>
              <p className="text-xs text-gray-400 dark:text-gray-500 leading-snug">{s.desc}</p>
            </button>
          ))}
        </div>

        <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
          推荐伙伴
        </h2>
        <div className="space-y-3">
          {agents.filter((a) => !a.isCustom).slice(0, 3).map((agent) => (
            <div
              key={agent.id}
              onClick={() => navigate(`/agent/${agent.id}`)}
              className="flex items-center gap-3 bg-white dark:bg-dark-card rounded-2xl p-3 cursor-pointer shadow-card hover:shadow-card-hover dark:hover:bg-dark-card transition-all card-interactive border border-gray-100/80 dark:border-dark-border/30"
            >
              <Avatar name={agent.name} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-semibold text-sm dark:text-white">{agent.nameZh}</span>
                  <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-md">
                    {ROLE_LABELS[agent.role]}
                  </span>
                </div>
                <p className="text-xs text-gray-400 dark:text-gray-500 truncate leading-snug">{agent.personality}</p>
              </div>
              <ChevronRight size={16} className="text-gray-300 dark:text-gray-600 shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {shareOpen && <ShareMomentsSheet stats={stats} onClose={() => setShareOpen(false)} />}
    </div>
  );
}
