import type { LearningStats } from '@/utils/learningStats';

export const MOMENTS_APP_NAME = 'LangBuddy';
export const MOMENTS_APP_URL = 'https://langbuddy.app';

export interface MomentsSharePayload {
  title: string;
  text: string;
  url: string;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'unsupported';

/**
 * Builds the caption a user posts to WeChat Moments (朋友圈).
 * Pure and deterministic so the copy can be previewed and unit-tested.
 */
export function buildMomentsShareText(stats: LearningStats): string {
  const lines: string[] = [];

  if (stats.streak > 1) {
    lines.push(`我在 ${MOMENTS_APP_NAME} 已经连续练习英语 ${stats.streak} 天啦 🔥`);
  } else if (stats.daysPracticed > 0) {
    lines.push(`我在 ${MOMENTS_APP_NAME} 开启了英语口语练习之旅 🚀`);
  } else {
    lines.push(`我刚开始用 ${MOMENTS_APP_NAME} 练习英语口语 ✨`);
  }

  const highlights: string[] = [];
  if (stats.messagesSent > 0) highlights.push(`累计对话 ${stats.messagesSent} 句`);
  if (stats.partnersCount > 0) highlights.push(`结识 ${stats.partnersCount} 位 AI 学习伙伴`);
  if (highlights.length > 0) {
    lines.push(`${highlights.join('，')}。`);
  }

  lines.push('一起来练口语吧 👉');
  lines.push('#英语打卡 #LangBuddy');

  return lines.join('\n');
}

export function buildMomentsPayload(stats: LearningStats): MomentsSharePayload {
  return {
    title: `${MOMENTS_APP_NAME} · 英语打卡`,
    text: buildMomentsShareText(stats),
    url: MOMENTS_APP_URL,
  };
}

/**
 * Shares the payload to WeChat Moments.
 *
 * On mobile the native Web Share sheet includes WeChat, where the user can pick
 * "朋友圈". When Web Share is unavailable (most desktop browsers) we fall back to
 * copying the caption to the clipboard so the user can paste it into WeChat manually.
 *
 * A dedicated native WeChat SDK plugin can be plugged in here later without
 * changing callers.
 */
export async function shareToMoments(payload: MomentsSharePayload): Promise<ShareOutcome> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;

  if (nav?.share) {
    try {
      await nav.share({ title: payload.title, text: payload.text, url: payload.url });
      return 'shared';
    } catch (err) {
      // The user dismissing the share sheet throws AbortError — treat as a cancel, not a failure.
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Any other Web Share failure falls through to the clipboard fallback.
    }
  }

  const clipboardText = `${payload.text}\n${payload.url}`;
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(clipboardText);
      return 'copied';
    } catch {
      return 'unsupported';
    }
  }

  return 'unsupported';
}
