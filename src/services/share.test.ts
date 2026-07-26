import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildMomentsShareText,
  buildMomentsPayload,
  shareToMoments,
  MOMENTS_APP_NAME,
} from './share';
import type { LearningStats } from '@/utils/learningStats';

const base: LearningStats = { messagesSent: 0, daysPracticed: 0, partnersCount: 0, streak: 0 };

describe('buildMomentsShareText', () => {
  it('highlights a streak of more than one day', () => {
    const text = buildMomentsShareText({ ...base, streak: 7, daysPracticed: 7, messagesSent: 42, partnersCount: 3 });
    expect(text).toContain('连续练习英语 7 天');
    expect(text).toContain('累计对话 42 句');
    expect(text).toContain('结识 3 位 AI 学习伙伴');
    expect(text).toContain('#英语打卡');
  });

  it('uses an onboarding tone when nothing has been practiced yet', () => {
    const text = buildMomentsShareText(base);
    expect(text).toContain(`我刚开始用 ${MOMENTS_APP_NAME}`);
    expect(text).not.toContain('累计对话');
  });

  it('omits highlight metrics that are zero', () => {
    const text = buildMomentsShareText({ ...base, daysPracticed: 1, messagesSent: 5, streak: 1 });
    expect(text).toContain('累计对话 5 句');
    expect(text).not.toContain('学习伙伴');
  });
});

describe('shareToMoments', () => {
  const payload = buildMomentsPayload({ ...base, streak: 3, messagesSent: 10, partnersCount: 2 });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the Web Share API when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    const outcome = await shareToMoments(payload);
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: payload.title, text: payload.text, url: payload.url });
  });

  it('treats an AbortError from the share sheet as a cancel', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    vi.stubGlobal('navigator', { share });
    const outcome = await shareToMoments(payload);
    expect(outcome).toBe('cancelled');
  });

  it('falls back to copying the caption when Web Share is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const outcome = await shareToMoments(payload);
    expect(outcome).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${payload.text}\n${payload.url}`);
  });

  it('falls back to clipboard when Web Share throws a non-abort error', async () => {
    const share = vi.fn().mockRejectedValue(new Error('boom'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    const outcome = await shareToMoments(payload);
    expect(outcome).toBe('copied');
  });

  it('reports unsupported when neither share nor clipboard exist', async () => {
    vi.stubGlobal('navigator', {});
    const outcome = await shareToMoments(payload);
    expect(outcome).toBe('unsupported');
  });
});
