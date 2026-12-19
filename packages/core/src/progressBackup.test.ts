import { describe, expect, it } from 'vitest';
import {
  PROGRESS_BACKUP_PREFIX,
  decodeProgressBackup,
  encodeProgressBackup,
} from './progressBackup';
import type { ProgressState } from './types';

const sample: ProgressState = {
  version: 1,
  onboarded: true,
  cards: {
    w_008: {
      cardId: 'w_008',
      seen: 2,
      lastSeenAt: 1_760_000_000_000,
      dueAt: 1_760_300_000_000,
      intervalDays: 3,
    },
    c_yao: {
      cardId: 'c_yao',
      seen: 1,
      lastSeenAt: 1_759_000_000_000,
      dueAt: 1_759_100_000_000,
      intervalDays: 1,
    },
  },
  session: {
    id: 'session-1760000000000',
    date: '2026-11-01',
    cardIds: ['w_008', 'c_yao'],
    completedIds: ['w_008'],
    startedAt: 1_720_000_000_000,
  },
  lastSessionDate: '2026-11-01',
  settings: {
    rate: 0.7,
    showPinyin: true,
    textScale: 'large',
    voiceName: 'Microsoft 晓晓 - Chinese (Simplified)',
  },
  stats: { sessionsFinished: 3, cardsFinished: 21 },
};

describe('progress backup text', () => {
  it('完整往返：卡、会话、设置、统计、日期都不丢', () => {
    const code = encodeProgressBackup(sample);
    expect(code.startsWith(`${PROGRESS_BACKUP_PREFIX}.`)).toBe(true);
    expect(code.includes('\n')).toBe(false);

    const decoded = decodeProgressBackup(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.progress).toEqual(sample);
    expect(decoded.summary).toEqual({
      cards: 2,
      sessionsFinished: 3,
      cardsFinished: 21,
      lastSessionDate: '2026-11-01',
    });
  });

  it('聊天软件折行/多打了空格也能还原', () => {
    const code = encodeProgressBackup(sample);
    const wrapped = `${code.slice(0, 40)}\n  ${code.slice(40, 80)}\r\n${code.slice(80)}`;
    const decoded = decodeProgressBackup(wrapped);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.progress.stats.cardsFinished).toBe(21);
  });

  it('少了开头、内容被改、复制不全都会拒绝，不会覆盖当前进度', () => {
    const code = encodeProgressBackup(sample);
    const withoutPrefix = code.slice(PROGRESS_BACKUP_PREFIX.length + 1);
    expect(decodeProgressBackup(withoutPrefix).ok).toBe(false);
    expect(decodeProgressBackup(`${code.slice(0, -1)}A`).ok).toBe(false);
    expect(decodeProgressBackup(code.slice(0, Math.floor(code.length / 2))).ok).toBe(false);
  });

  it('空文本和随机文本给出清楚提示', () => {
    expect(decodeProgressBackup('   ').ok).toBe(false);
    const random = decodeProgressBackup('你好，这是我今天的作业');
    expect(random.ok).toBe(false);
    if (!random.ok) expect(random.message).toContain(PROGRESS_BACKUP_PREFIX);
  });

  it('导出前会兜底修复缺失字段，空进度也能还原', () => {
    const empty = encodeProgressBackup({} as ProgressState);
    const decoded = decodeProgressBackup(empty);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.progress.onboarded).toBe(false);
    expect(decoded.progress.cards).toEqual({});
    expect(decoded.progress.stats).toEqual({ sessionsFinished: 0, cardsFinished: 0 });
  });

  it('550 张卡全部学过的长文本也能完整还原', () => {
    const cards: ProgressState['cards'] = {};
    for (let i = 1; i <= 550; i += 1) {
      cards[`w_${String(i).padStart(3, '0')}`] = {
        cardId: `w_${String(i).padStart(3, '0')}`,
        seen: 1,
        lastSeenAt: 1_760_000_000_000 + i,
        dueAt: 1_760_500_000_000 + i,
        intervalDays: 1,
      };
    }
    const code = encodeProgressBackup({ ...sample, cards });
    expect(code.length).toBeLessThan(600_000);
    const decoded = decodeProgressBackup(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.summary.cards).toBe(550);
      expect(decoded.progress.cards.w_550?.cardId).toBe('w_550');
    }
  });

  it('会话完成时间和全部卡片字段都能保留', () => {
    const withFinished: ProgressState = {
      ...sample,
      session: { ...sample.session!, finishedAt: 1_720_000_100_000 },
    };
    const decoded = decodeProgressBackup(encodeProgressBackup(withFinished));
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.progress.session?.finishedAt).toBe(1_720_000_100_000);
  });
});
