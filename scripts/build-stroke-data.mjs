#!/usr/bin/env node
/**
 * 把当前词卡目标字需要用的 Hanzi Writer 笔顺数据裁到 public/stroke-data。
 *
 * 只带当前 550 张卡目标词里的唯一汉字（约 526 个），不是整个 3 万多字的库。
 * 数据文件按 Unicode 码点命名，运行时由 StrokeMedia 按需 fetch 当前一个字。
 * 构建失败比缺图静默好：任何目标字没有笔顺数据，脚本直接退出 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DECK_FILE = path.join(ROOT, 'apps', 'web', 'src', 'content', 'cards.generated.json');
const OUT_DIR = path.join(ROOT, 'apps', 'web', 'public', 'stroke-data');
const require = createRequire(import.meta.url);
const webRequire = createRequire(path.join(ROOT, 'apps', 'web', 'package.json'));

function packageDir(name, req) {
  return path.dirname(req.resolve(`${name}/package.json`));
}

function fileKey(char) {
  return char.codePointAt(0).toString(16).padStart(4, '0');
}

if (!fs.existsSync(DECK_FILE)) {
  console.error('✗ 找不到 cards.generated.json，先运行 pnpm content:build');
  process.exit(1);
}

const deck = JSON.parse(fs.readFileSync(DECK_FILE, 'utf8'));
const cards = Array.isArray(deck) ? deck : deck.cards;
if (!Array.isArray(cards) || cards.length === 0) {
  console.error('✗ cards.generated.json 里没有卡片');
  process.exit(1);
}

const chars = [
  ...new Set(
    cards.flatMap((card) =>
      Array.from(String(card.text ?? '')).filter((char) => /\p{Script=Han}/u.test(char)),
    ),
  ),
].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0));

const dataDir = packageDir('hanzi-writer-data', require);
const writerDir = packageDir('hanzi-writer', webRequire);
const dataPkg = JSON.parse(fs.readFileSync(path.join(dataDir, 'package.json'), 'utf8'));
const missing = [];
const invalid = [];
const items = [];
let totalBytes = 0;

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const char of chars) {
  const source = path.join(dataDir, `${char}.json`);
  if (!fs.existsSync(source)) {
    missing.push(char);
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(source, 'utf8'));
  } catch {
    invalid.push(`${char}（JSON 解析失败）`);
    continue;
  }
  if (
    !Array.isArray(data.strokes) ||
    data.strokes.length === 0 ||
    !Array.isArray(data.medians) ||
    data.medians.length !== data.strokes.length
  ) {
    invalid.push(`${char}（strokes/medians 缺失或数量不一致）`);
    continue;
  }
  const file = `${fileKey(char)}.json`;
  fs.copyFileSync(source, path.join(OUT_DIR, file));
  totalBytes += fs.statSync(source).size;
  items.push({ char, file, strokes: data.strokes.length });
}

if (missing.length || invalid.length) {
  console.error(`✗ 笔顺数据不完整：缺 ${missing.length} 字，异常 ${invalid.length} 字`);
  if (missing.length) console.error(`  缺字：${missing.join(' ')}`);
  if (invalid.length) console.error(`  异常：${invalid.join(' ')}`);
  process.exit(1);
}

fs.copyFileSync(path.join(dataDir, 'ARPHICPL.TXT'), path.join(OUT_DIR, 'ARPHICPL.TXT'));
fs.copyFileSync(path.join(writerDir, 'LICENSE'), path.join(OUT_DIR, 'HANZI-WRITER-LICENSE.txt'));
fs.writeFileSync(
  path.join(OUT_DIR, 'README.txt'),
  [
    '字伴笔顺数据（由 scripts/build-stroke-data.mjs 生成，请勿手改）',
    '',
    `字符数：${items.length}（来自 ${cards.length} 张词卡的目标词）`,
    `来源：hanzi-writer-data@${dataPkg.version}（Make Me a Hanzi，Arphic Public License）`,
    '运行时库：hanzi-writer（MIT）',
    '许可证全文：ARPHICPL.TXT、HANZI-WRITER-LICENSE.txt',
    '',
  ].join('\n'),
  'utf8',
);
fs.writeFileSync(
  path.join(OUT_DIR, 'manifest.json'),
  `${JSON.stringify(
    {
      version: 1,
      generatedBy: 'scripts/build-stroke-data.mjs',
      cards: cards.length,
      count: items.length,
      dataPackage: `hanzi-writer-data@${dataPkg.version}`,
      license: 'Arphic Public License (data); MIT (hanzi-writer)',
      items,
    },
    null,
    2,
  )}\n`,
  'utf8',
);

console.log(`✓ 笔顺数据：${items.length} 个字，共 ${(totalBytes / 1024).toFixed(1)} KB`);
console.log(`  输出：apps/web/public/stroke-data/（${cards.length} 张卡目标词）`);
