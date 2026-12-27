import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { strokeDataFile } from './strokeData';

describe('stroke order data', () => {
  it('使用 Unicode 码点文件名，含扩展区字符', () => {
    expect(strokeDataFile('药')).toBe('836f.json');
    expect(strokeDataFile('高')).toBe('9ad8.json');
    expect(strokeDataFile('血')).toBe('8840.json');
    expect(strokeDataFile('压')).toBe('538b.json');
    expect(strokeDataFile('𠀀')).toBe('20000.json');
  });

  it('本地笔顺数据覆盖当前全部词卡目标字，且带许可证文件', () => {
    const root = process.cwd();
    const cards = JSON.parse(
      fs.readFileSync(path.join(root, 'apps/web/src/content/cards.generated.json'), 'utf8'),
    ).cards as Array<{ text: string }>;
    const chars = [
      ...new Set(cards.flatMap((card) => Array.from(card.text)).filter((char) => /\p{Script=Han}/u.test(char))),
    ];
    const dir = path.join(root, 'apps/web/public/stroke-data');
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as {
      count: number;
      items: Array<{ char: string; file: string; strokes: number }>;
    };

    expect(chars).toHaveLength(526);
    expect(manifest.count).toBe(chars.length);
    expect(new Set(manifest.items.map((item) => item.char))).toEqual(new Set(chars));
    for (const item of manifest.items) {
      expect(item.strokes).toBeGreaterThan(0);
      expect(fs.existsSync(path.join(dir, item.file))).toBe(true);
    }
    expect(fs.existsSync(path.join(dir, 'ARPHICPL.TXT'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'HANZI-WRITER-LICENSE.txt'))).toBe(true);
  });
});
