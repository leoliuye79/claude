import type { Message } from '@/types';

export interface LearningStats {
  /** Number of text messages the user has sent. */
  messagesSent: number;
  /** Number of distinct calendar days the user practiced on. */
  daysPracticed: number;
  /** Number of distinct conversations the user sent a message in. */
  partnersCount: number;
  /** Consecutive-day streak ending on `now` (0 if the user hasn't practiced today or yesterday). */
  streak: number;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * Derives sharable learning statistics from the raw message log.
 * Pure so it can be unit-tested and reused by the share preview.
 */
export function computeLearningStats(messages: Message[], now: Date = new Date()): LearningStats {
  const userMessages = messages.filter((m) => m.sender === 'user' && m.type === 'text');

  const days = new Set<string>();
  const partners = new Set<string>();
  for (const m of userMessages) {
    days.add(dayKey(new Date(m.createdAt)));
    partners.add(m.conversationId);
  }

  return {
    messagesSent: userMessages.length,
    daysPracticed: days.size,
    partnersCount: partners.size,
    streak: computeStreak(days, now),
  };
}

/** Counts consecutive days with activity, walking backwards from today (or yesterday). */
function computeStreak(days: Set<string>, now: Date): number {
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Allow the streak to still count if the user practiced yesterday but not yet today.
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }

  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
