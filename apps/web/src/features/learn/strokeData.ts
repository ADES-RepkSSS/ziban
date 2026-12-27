import type { CharacterJson } from 'hanzi-writer';

/** 与 scripts/build-stroke-data.mjs 相同的码点文件名，例如 药 → 836f.json。 */
export function strokeDataFile(char: string): string {
  const codePoint = char.codePointAt(0);
  if (codePoint === undefined) throw new Error('空字符没有笔顺数据');
  return `${codePoint.toString(16).padStart(4, '0')}.json`;
}

const cache = new Map<string, Promise<CharacterJson>>();

function isCharacterJson(value: unknown): value is CharacterJson {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<CharacterJson>;
  return (
    Array.isArray(data.strokes) &&
    data.strokes.length > 0 &&
    data.strokes.every((stroke) => typeof stroke === 'string') &&
    Array.isArray(data.medians) &&
    data.medians.length === data.strokes.length
  );
}

/** 只读取本地 public/stroke-data 下的当前字，不访问 CDN 或任何外部服务。 */
export function loadStrokeData(char: string): Promise<CharacterJson> {
  const cached = cache.get(char);
  if (cached) return cached;

  const request = (async () => {
    const url = new URL(`stroke-data/${strokeDataFile(char)}`, document.baseURI);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`笔顺数据缺失：${char}`);
    const data: unknown = await response.json();
    if (!isCharacterJson(data)) throw new Error(`笔顺数据损坏：${char}`);
    return data;
  })();

  cache.set(char, request);
  request.catch(() => {
    if (cache.get(char) === request) cache.delete(char);
  });
  return request;
}
