import { describe, expect, it } from 'vitest';
import {
  applyNumericReadingsToTokens,
  numberToJapaneseKana,
  numberWithCounterToKana,
} from './japaneseNumberReading';
import {
  analyzeMorphemes,
  kanaToHepburnRomaji,
  sudachiTokensToMorphemes,
} from './morphemeService';
import type { SudachiRawToken } from './sudachiService';

describe('japaneseNumberReading (数字＋単位の桁読み・音便・ローマ字ルビ)', () => {
  it('基本の桁読み・音便・カンマ・小数・全角数字を正確にかな変換できる', () => {
    expect(numberToJapaneseKana('123')).toBe('ひゃくにじゅうさん');
    expect(numberToJapaneseKana('１２３')).toBe('ひゃくにじゅうさん');
    expect(numberToJapaneseKana('300')).toBe('さんびゃく');
    expect(numberToJapaneseKana('600')).toBe('ろっぴゃく');
    expect(numberToJapaneseKana('800')).toBe('はっぴゃく');
    expect(numberToJapaneseKana('3000')).toBe('さんぜん');
    expect(numberToJapaneseKana('8000')).toBe('はっせん');
    expect(numberToJapaneseKana('1,200')).toBe('せんにひゃく');
    expect(numberToJapaneseKana('3.14')).toBe('さんてんいちよん');
  });

  it('助数詞（単位）付きの特殊読み・促音・連濁を正確にかな＆ローマ字変換できる', () => {
    const cases: Array<[string, string, string, string]> = [
      ['1,200', '円', 'せんにひゃくえん', 'sennihyakuen'],
      ['1', '人', 'ひとり', 'hitori'],
      ['2', '人', 'ふたり', 'futari'],
      ['3', '人', 'さんにん', 'sannin'],
      ['1', '本', 'いっぽん', 'ippon'],
      ['3', '本', 'さんぼん', 'sanbon'],
      ['6', '本', 'ろっぽん', 'roppon'],
      ['1', '日', 'ついたち', 'tsuitachi'],
      ['20', '日', 'はつか', 'hatsuka'],
      ['2026', '年', 'にせんにじゅうろくねん', 'nisennijuurokunen'],
      ['4', '時', 'よじ', 'yoji'],
      ['30', '分', 'さんじゅっぷん', 'sanjuppun'],
      ['4', '月', 'しがつ', 'shigatsu'],
      ['7', '月', 'しちがつ', 'shichigatsu'],
      ['9', '月', 'くがつ', 'kugatsu'],
      ['1', 'つ', 'ひとつ', 'hitotsu'],
      ['10', 'つ', 'とお', 'too'],
    ];

    for (const [num, unit, expectedKana, expectedRomaji] of cases) {
      const kana = numberWithCounterToKana(num, unit);
      expect(kana, `${num}${unit} kana`).toBe(expectedKana);
      expect(kanaToHepburnRomaji(kana ?? ''), `${num}${unit} romaji`).toBe(expectedRomaji);
    }
  });

  it('Sudachiが分割したトークン列（1,200円 / 3.14 / 4時30分）をマージしてローマ字ルビを付与できる', () => {
    const raw: SudachiRawToken[] = [
      { surface: '1', pos: '名詞', posDetail: ['名詞', '数詞'], normalizedForm: '1', dictionaryForm: '1', reading: 'イチ', dictionaryId: 0 },
      { surface: ',', pos: '補助記号', posDetail: ['補助記号', '読点'], normalizedForm: ',', dictionaryForm: ',', reading: ',', dictionaryId: 0 },
      { surface: '200', pos: '名詞', posDetail: ['名詞', '数詞'], normalizedForm: '200', dictionaryForm: '200', reading: 'ニヒャク', dictionaryId: 0 },
      { surface: '円', pos: '接尾辞', posDetail: ['接尾辞', '名詞的', '助数詞可能'], normalizedForm: '円', dictionaryForm: '円', reading: 'エン', dictionaryId: 0 },
      { surface: 'と', pos: '助詞', posDetail: ['助詞'], normalizedForm: 'と', dictionaryForm: 'と', reading: 'ト', dictionaryId: 0 },
      { surface: '4', pos: '名詞', posDetail: ['名詞', '数詞'], normalizedForm: '4', dictionaryForm: '4', reading: 'ヨン', dictionaryId: 0 },
      { surface: '時', pos: '接尾辞', posDetail: ['接尾辞', '名詞的', '助数詞可能'], normalizedForm: '時', dictionaryForm: '時', reading: 'ジ', dictionaryId: 0 },
      { surface: '30', pos: '名詞', posDetail: ['名詞', '数詞'], normalizedForm: '30', dictionaryForm: '30', reading: 'サンジュウ', dictionaryId: 0 },
      { surface: '分', pos: '接尾辞', posDetail: ['接尾辞', '名詞的', '助数詞可能'], normalizedForm: '分', dictionaryForm: '分', reading: 'フン', dictionaryId: 0 },
    ];

    const tokens = sudachiTokensToMorphemes(raw);
    expect(tokens.map((t) => [t.surface, t.hiragana, t.romaji])).toEqual([
      ['1,200円', 'せんにひゃくえん', 'sennihyakuen'],
      ['と', 'と', 'to'],
      ['4時', 'よじ', 'yoji'],
      ['30分', 'さんじゅっぷん', 'sanjuppun'],
    ]);
  });

  it('実際の形態素解析パイプライン（analyzeMorphemes）で 3.14 や 6本 に正しいローマ字ルビが付く', async () => {
    const tokens = await analyzeMorphemes('鉛筆を6本と3.14を買った。');
    const sixHon = tokens.find((t) => t.surface === '6本');
    const pi = tokens.find((t) => t.surface === '3.14');

    expect(sixHon).toMatchObject({
      surface: '6本',
      hiragana: 'ろっぽん',
      romaji: 'roppon',
    });
    expect(pi).toMatchObject({
      surface: '3.14',
      hiragana: 'さんてんいちよん',
      romaji: 'santen\'ichiyon',
    });

    // applyNumericReadingsToTokens 直接呼び出しでも全角数字が通ること
    const fullWidth = applyNumericReadingsToTokens(
      [{ surface: '１２３', hiragana: '１２３', romaji: '１２３', pos: '名詞', hasKanji: false, isSymbol: false }],
      kanaToHepburnRomaji,
    );
    expect(fullWidth[0].hiragana).toBe('ひゃくにじゅうさん');
    expect(fullWidth[0].romaji).toBe('hyakunijuusan');
  });
});

describe('助数詞の読みの追加確認', () => {
  it('3泊・3発は半濁音、100分・1000分は「ぷん」になる', async () => {
    const { numberWithCounterToKana } = await import('./japaneseNumberReading');
    expect(numberWithCounterToKana('3', '泊')).toBe('さんぱく');
    expect(numberWithCounterToKana('3', '発')).toBe('さんぱつ');
    expect(numberWithCounterToKana('100', '分')).toBe('ひゃっぷん');
    expect(numberWithCounterToKana('1000', '分')).toBe('せんぷん');
  });
  it('表に無い「constructor」などは助数詞として扱わない', async () => {
    const { numberWithCounterToKana } = await import('./japaneseNumberReading');
    expect(numberWithCounterToKana('3', 'constructor')).toBeNull();
    expect(numberWithCounterToKana('3', 'toString')).toBeNull();
  });
});
