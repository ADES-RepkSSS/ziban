/**
 * 学习进度备份文本。
 *
 * 网页版和 Electron 共用：不经过任何文件、网络或 Electron 专有 API。
 * 格式是一行纯文本：ZIBAN-PROGRESS-1.<8位校验>.<base64url(UTF-8 JSON)>。
 * 复制时夹带的空格/换行会在解析前去掉，所以聊天软件自动折行也能恢复。
 */

import { normalizeProgress } from './schedule.js';
import type { ProgressState } from './types.js';

export const PROGRESS_BACKUP_PREFIX = 'ZIBAN-PROGRESS-1';
/** 正常进度只有几 KB；给未来 5000 张卡和更多记录留余量，同时挡住误贴超大文本。 */
const MAX_BACKUP_CHARS = 600_000;
const MAX_CARDS = 5_000;

export interface ProgressBackupSummary {
  cards: number;
  sessionsFinished: number;
  cardsFinished: number;
  lastSessionDate: string | null;
}

export type ProgressBackupDecodeResult =
  | {
      ok: true;
      progress: ProgressState;
      summary: ProgressBackupSummary;
    }
  | { ok: false; message: string };

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const triple = (a << 16) | (b << 8) | c;
    out += BASE64URL[(triple >>> 18) & 63];
    out += BASE64URL[(triple >>> 12) & 63];
    if (i + 1 < bytes.length) out += BASE64URL[(triple >>> 6) & 63];
    if (i + 2 < bytes.length) out += BASE64URL[triple & 63];
  }
  return out;
}

function base64UrlToBytes(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const remainder = value.length % 4;
  if (remainder === 1) return null;
  const padding = (4 - remainder) % 4;
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padding);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** FNV-1a 32-bit：用来发现抄漏/改动，不是防篡改签名。 */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function summarize(progress: ProgressState): ProgressBackupSummary {
  return {
    cards: Object.keys(progress.cards).length,
    sessionsFinished: progress.stats.sessionsFinished,
    cardsFinished: progress.stats.cardsFinished,
    lastSessionDate: progress.lastSessionDate,
  };
}

/**
 * 把当前进度编成可复制文本。
 * 只包含学习进度（卡、会话、设置、统计），不包含 API Key 或屏幕配置。
 */
export function encodeProgressBackup(progress: ProgressState): string {
  const normalized = normalizeProgress(progress);
  const json = JSON.stringify(normalized);
  const payload = bytesToBase64Url(new TextEncoder().encode(json));
  return `${PROGRESS_BACKUP_PREFIX}.${checksum(payload)}.${payload}`;
}

/** 解析并校验进度文本；不会修改当前 localStorage，由调用方确认后再保存。 */
export function decodeProgressBackup(input: string): ProgressBackupDecodeResult {
  const compact = input.replace(/\s+/g, '');
  if (!compact) return { ok: false, message: '先把进度文本粘贴进来。' };
  if (compact.length > MAX_BACKUP_CHARS) {
    return { ok: false, message: '这段文本太长了，不像字伴的进度文本。' };
  }
  const head = `${PROGRESS_BACKUP_PREFIX}.`;
  if (!compact.startsWith(head)) {
    return {
      ok: false,
      message: `开头不对。进度文本应该以 ${PROGRESS_BACKUP_PREFIX}. 开头。`,
    };
  }
  const rest = compact.slice(head.length);
  const dot = rest.indexOf('.');
  if (dot <= 0 || dot === rest.length - 1) {
    return { ok: false, message: '进度文本不完整，请整段重新复制。' };
  }
  const givenChecksum = rest.slice(0, dot).toLowerCase();
  const payload = rest.slice(dot + 1);
  if (!/^[0-9a-f]{8}$/.test(givenChecksum) || checksum(payload) !== givenChecksum) {
    return {
      ok: false,
      message: '这段进度文本可能没复制全，或者中间被改了。请把整段（包括开头和结尾）重新复制。',
    };
  }
  const bytes = base64UrlToBytes(payload);
  if (!bytes) return { ok: false, message: '进度文本的编码坏了，请重新生成。' };

  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, message: '进度文本解不开，请重新生成或重新复制。' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, message: '这段文本不是字伴的学习进度。' };
  }
  if ((raw as { version?: unknown }).version !== 1) {
    return { ok: false, message: '这段进度文本的版本不对，当前版本还原不了。' };
  }
  const progress = normalizeProgress(raw);
  if (Object.keys(progress.cards).length > MAX_CARDS) {
    return { ok: false, message: '这段进度里的卡片太多了，当前版本还原不了。' };
  }
  return { ok: true, progress, summary: summarize(progress) };
}
