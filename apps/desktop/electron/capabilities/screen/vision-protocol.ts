/**
 * macOS Vision OCR helper 的 NDJSON 协议解析（纯函数，不依赖 Electron）。
 *
 * 兼容新旧两种启动握手包：
 * - 新版 Swift helper：`{"id":"ready","ready":true,"ok":true,...}`
 * - 旧版预编译二进制：`{"id":"ready","ok":true,...}`（无 ready 字段）
 */

import type { RawOcrLine } from '@ziban/core';

export interface VisionLine {
  id?: string;
  ready?: boolean;
  ok?: boolean;
  error?: string;
  engine?: string;
  width?: number;
  height?: number;
  ocrMs?: number;
  lines?: RawOcrLine[];
}

export interface VisionReadyState {
  ok: boolean;
  message: string | null;
}

export function isVisionReadyPacket(line: VisionLine): boolean {
  return Boolean(line.ready || line.id === 'ready');
}

export function parseVisionReady(line: VisionLine): VisionReadyState {
  const ok = line.ok !== false;
  return {
    ok,
    message: ok ? null : (line.error ?? 'Mac 认字工具不可用'),
  };
}
