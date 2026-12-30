import { describe, expect, it } from 'vitest';
import { isVisionReadyPacket, parseVisionReady } from './vision-protocol';

describe('macOS Vision OCR handshake protocol', () => {
  it('recognizes startup ready packets with or without explicit ready boolean', () => {
    const legacy = {
      id: 'ready',
      ok: true,
      engine: 'apple-vision',
      width: 0,
      height: 0,
      ocrMs: 0,
      lines: [],
    };
    const explicit = { ...legacy, ready: true };

    expect(isVisionReadyPacket(legacy)).toBe(true);
    expect(parseVisionReady(legacy)).toEqual({ ok: true, message: null });
    expect(isVisionReadyPacket(explicit)).toBe(true);
    expect(parseVisionReady(explicit)).toEqual({ ok: true, message: null });
  });

  it('preserves unsupported macOS error message on failed startup packet', () => {
    const unsupported = {
      id: 'ready',
      ready: true,
      ok: false,
      error: 'VISION_UNSUPPORTED: 需要 macOS 11 或更新系统',
    };
    expect(isVisionReadyPacket(unsupported)).toBe(true);
    expect(parseVisionReady(unsupported)).toEqual({
      ok: false,
      message: 'VISION_UNSUPPORTED: 需要 macOS 11 或更新系统',
    });
  });

  it('does not confuse normal OCR responses with startup ready packets', () => {
    const normal = { id: '1', ok: true, width: 320, height: 180, ocrMs: 42, lines: [] };
    expect(isVisionReadyPacket(normal)).toBe(false);
  });
});
