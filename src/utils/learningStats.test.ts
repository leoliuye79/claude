import { describe, it, expect } from 'vitest';
import { computeLearningStats } from './learningStats';
import type { Message } from '@/types';

function userMsg(conversationId: string, createdAt: string, overrides: Partial<Message> = {}): Message {
  return {
    id: `${conversationId}-${createdAt}`,
    conversationId,
    sender: 'user',
    type: 'text',
    content: 'hello',
    status: 'sent',
    createdAt,
    ...overrides,
  };
}

describe('computeLearningStats', () => {
  it('returns zeroed stats for no messages', () => {
    const stats = computeLearningStats([], new Date('2024-06-15T10:00:00'));
    expect(stats).toEqual({ messagesSent: 0, daysPracticed: 0, partnersCount: 0, streak: 0 });
  });

  it('counts only user text messages', () => {
    const messages: Message[] = [
      userMsg('c1', '2024-06-15T09:00:00'),
      userMsg('c1', '2024-06-15T09:05:00', { sender: 'agent' }),
      userMsg('c1', '2024-06-15T09:06:00', { type: 'voice' }),
    ];
    const stats = computeLearningStats(messages, new Date('2024-06-15T10:00:00'));
    expect(stats.messagesSent).toBe(1);
  });

  it('counts distinct days and partners', () => {
    const messages: Message[] = [
      userMsg('c1', '2024-06-14T09:00:00'),
      userMsg('c1', '2024-06-15T09:00:00'),
      userMsg('c2', '2024-06-15T10:00:00'),
    ];
    const stats = computeLearningStats(messages, new Date('2024-06-15T12:00:00'));
    expect(stats.messagesSent).toBe(3);
    expect(stats.daysPracticed).toBe(2);
    expect(stats.partnersCount).toBe(2);
  });

  it('computes a consecutive-day streak ending today', () => {
    const messages: Message[] = [
      userMsg('c1', '2024-06-13T09:00:00'),
      userMsg('c1', '2024-06-14T09:00:00'),
      userMsg('c1', '2024-06-15T09:00:00'),
    ];
    const stats = computeLearningStats(messages, new Date('2024-06-15T12:00:00'));
    expect(stats.streak).toBe(3);
  });

  it('still counts the streak when the last activity was yesterday', () => {
    const messages: Message[] = [
      userMsg('c1', '2024-06-13T09:00:00'),
      userMsg('c1', '2024-06-14T09:00:00'),
    ];
    const stats = computeLearningStats(messages, new Date('2024-06-15T12:00:00'));
    expect(stats.streak).toBe(2);
  });

  it('resets the streak when there is a gap of two or more days', () => {
    const messages: Message[] = [
      userMsg('c1', '2024-06-10T09:00:00'),
      userMsg('c1', '2024-06-11T09:00:00'),
    ];
    const stats = computeLearningStats(messages, new Date('2024-06-15T12:00:00'));
    expect(stats.streak).toBe(0);
  });
});
