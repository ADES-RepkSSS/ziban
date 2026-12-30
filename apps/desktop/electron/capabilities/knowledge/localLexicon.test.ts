import { describe, expect, it } from 'vitest';
import type { Card } from '@ziban/core';
import { LocalLexicon } from './localLexicon';

function makeCard(text: string, pinyin: string[]): Card {
  return {
    id: `card-${text}`,
    text,
    chars: Array.from(text),
    pinyin,
    meaning: `${text}的意思`,
    meaning_source: { dict: 'self', entry: text },
    sentence: `这是一句${text}的例句。`,
    sentence_source: { corpus: 'self' },
    scene: 'money',
    level: 1,
    image: { file: 'bank.svg', lib: 'self', license: 'CC-BY-SA-4.0' },
    imageUrl: './images/bank.svg',
    order: 1,
    status: 'draft',
    gen: { model: 'test', prompt_ver: '1', hash: '0' },
  };
}

describe('LocalLexicon.pinyinFor', () => {
  it('uses context-aware pinyin-pro for polyphonic multi-character words', () => {
    const lexicon = new LocalLexicon(
      [
        makeCard('银行', ['yín', 'háng']),
        makeCard('多少钱', ['duō', 'shao', 'qián']),
        makeCard('处理处', ['chù', 'lǐ', 'chù']),
        makeCard('调料', ['tiáo', 'liào']),
        makeCard('和面', ['huó', 'miàn']),
        makeCard('长大', ['zhǎng', 'dà']),
        makeCard('长度', ['cháng', 'dù']),
        makeCard('脚步', ['jiǎo', 'bù']),
        makeCard('暖气', ['nuǎn', 'qì']),
      ],
      'test-deck.json',
    );

    // 命中词卡本身时，沿用词卡注音。
    expect(lexicon.pinyinFor('银行')).toBe('yín háng');
    // 非词卡多字词不拼接单字缓存，避免多音字读错。
    expect(lexicon.pinyinFor('步行')).toBe('bù xíng');
    expect(lexicon.pinyinFor('行人')).toBe('xíng rén');
    expect(lexicon.pinyinFor('调查')).toBe('diào chá');
    expect(lexicon.pinyinFor('和平')).toBe('hé píng');
    expect(lexicon.pinyinFor('暖和')).toBe('nuǎn huo');
    // 单字查询仍可回退到词卡单字拼音。
    expect(lexicon.pinyinFor('步')).toBe('bù');
  });
});
