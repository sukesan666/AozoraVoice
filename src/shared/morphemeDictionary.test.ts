import { describe, expect, it } from 'vitest';
import type { DictionaryEntry, MorphemeToken } from './types';
import { applyDictionaryToMorphemes } from './morphemeDictionary';

const mkTok = (surface: string, hiragana: string, romaji: string, hasKanji = true): MorphemeToken => ({
  surface,
  hiragana,
  romaji,
  pos: '名詞',
  hasKanji,
  isSymbol: false,
});

describe('applyDictionaryToMorphemes', () => {
  it('かな読みのみ登録した場合、ふりがなとヘボン式ローマ字の両方が上書きされる', () => {
    const tokens = [mkTok('吾輩', 'わがはい', 'wagahai'), mkTok('は', 'は', 'wa', false)];
    const dict: DictionaryEntry[] = [{ id: '1', surface: '吾輩', reading: 'おれさま' }];

    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ surface: '吾輩', hiragana: 'おれさま', romaji: 'oresama' });
    expect(res[1]).toMatchObject({ surface: 'は', romaji: 'wa' });
  });

  it('複数トークンに分割された単語もトークン境界をまたいで1トークンに統合・上書きできる', () => {
    const tokens = [
      mkTok('夏目', 'なつめ', 'natsume'),
      mkTok('漱石', 'そうせき', 'souseki'),
      mkTok('です', 'です', 'desu', false),
    ];
    const dict: DictionaryEntry[] = [
      { id: '1', surface: '夏目漱石', reading: 'なつめそうせき', romaji: 'Natsume Soseki' },
    ];

    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      surface: '夏目漱石',
      hiragana: 'なつめそうせき',
      romaji: 'Natsume Soseki',
    });
    expect(res[1].surface).toBe('です');
  });

  it('ローマ字のみ指定した場合、元のふりがなを保持しつつローマ字だけ上書きされる', () => {
    const tokens = [mkTok('メロス', 'めろす', 'merosu', false)];
    const dict: DictionaryEntry[] = [{ id: '1', surface: 'メロス', reading: '', romaji: 'Melos' }];

    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res[0]).toMatchObject({
      surface: 'メロス',
      hiragana: 'めろす',
      romaji: 'Melos',
    });
  });
});
