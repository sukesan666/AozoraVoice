import { describe, expect, it } from 'vitest';
import type { DictionaryEntry, MorphemeToken } from './types';
import {
  applyDictionaryToMorphemes,
  applyRubyHintsAndDictionary,
} from './morphemeDictionary';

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

  it('原文ルビ(rubyHints)が形態素推定より優先され、原文ルビはユーザー辞書より優先される', () => {
    const tokens = [
      mkTok('大人', 'おとな', 'otona'),
      mkTok('と', 'と', 'to', false),
      mkTok('御二人', 'ごににん', 'goninin'),
    ];
    const rubyHints = [
      { surface: '大人', reading: 'うし' },
      { surface: '御二人', reading: 'おふたり' },
    ];
    const userDict: DictionaryEntry[] = [
      { id: '1', surface: '御二人', reading: 'ごにん', romaji: 'gonin' },
      { id: '2', surface: '大人', reading: 'たいじん', romaji: 'taijin' },
    ];

    const res = applyRubyHintsAndDictionary(tokens, rubyHints, userDict)!;
    // 「大人」: 原文ルビ（うし）が辞書（たいじん）より優先される
    expect(res[0]).toMatchObject({ surface: '大人', hiragana: 'うし', romaji: 'ushi' });
    // 「御二人」: 原文ルビ（おふたり）が辞書（ごにん）より優先される
    expect(res[2]).toMatchObject({ surface: '御二人', hiragana: 'おふたり', romaji: 'ofutari' });
  });

  it('原文ルビがない語は、ユーザー辞書の読みが形態素推定より優先される', () => {
    const tokens = [mkTok('吾輩', 'わがはい', 'wagahai')];
    const userDict: DictionaryEntry[] = [{ id: '1', surface: '吾輩', reading: 'おれさま' }];

    const res = applyRubyHintsAndDictionary(tokens, undefined, userDict)!;
    expect(res[0]).toMatchObject({ surface: '吾輩', hiragana: 'おれさま', romaji: 'oresama' });
  });

  it('単語の一部だけに登録語が当たっても、切り残した部分のふりがなに漢字が混ざらない', () => {
    const tokens = [mkTok('大学生', 'だいがくせい', 'daigakusei')];
    const dict: DictionaryEntry[] = [{ id: '1', surface: '学生', reading: 'がくせい' }];
    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ surface: '大', hiragana: 'だい', romaji: 'dai' });
    expect(res[1]).toMatchObject({ surface: '学生', hiragana: 'がくせい' });
  });

  it('後ろを切り残す場合も、元の読みから残りの読みを割り出す', () => {
    const tokens = [mkTok('学生証', 'がくせいしょう', 'gakuseishou')];
    const dict: DictionaryEntry[] = [{ id: '1', surface: '学生', reading: 'がくせい' }];
    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res[1]).toMatchObject({ surface: '証', hiragana: 'しょう', romaji: 'shou' });
  });

  it('読みを割り出せないときは、漢字を読みに混ぜるより登録語を当てはめない方を選ぶ', () => {
    // 元の読みが登録語の読みと食い違っていて、「大」の読みが分からない
    const tokens = [mkTok('大学生', 'おおまなぶい', 'oomanabui')];
    const dict: DictionaryEntry[] = [{ id: '1', surface: '学生', reading: 'がくせい' }];
    const res = applyDictionaryToMorphemes(tokens, dict)!;
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ surface: '大学生', hiragana: 'おおまなぶい' });
  });
});
