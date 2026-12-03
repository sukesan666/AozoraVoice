import { describe, expect, it } from 'vitest';
import { parseJumanppOutput, parseMecabLikeOutput } from './extraMorphemeEngines';

describe('extraMorphemeEngines parsers', () => {
  it('UniDic (Vibrato / Lindera) の MeCab 形式出力を正しくパースできる', () => {
    const sample = [
      'メロス\t名詞,固有名詞,人名,一般,*,*,メロス,メロス,メロス,メロス,メロス,メロス,固,*,*,*,*,メロス,メロス',
      'は\t助詞,係助詞,*,*,*,*,ハ,は,は,ワ,は,ワ,和',
      '激怒\t名詞,普通名詞,サ変可能,*,*,*,ゲキド,激怒,激怒,ゲキド,激怒,ゲキド,漢',
      'した\t動詞,非自立可能,*,*,サ行変格,連用形-一般,スル,為る,し,シ,する,スル,和',
      'EOS',
      '',
    ].join('\n');

    const tokens = parseMecabLikeOutput(sample);
    expect(tokens).toHaveLength(4);
    expect(tokens[0]).toMatchObject({ surface: 'メロス', pos: '名詞', reading: 'メロス' });
    expect(tokens[1]).toMatchObject({ surface: 'は', pos: '助詞', reading: 'ワ', pronunciation: 'ワ' });
    expect(tokens[2]).toMatchObject({ surface: '激怒', pos: '名詞', reading: 'ゲキド' });
    // 活用語「した」が基本形「スル」ではなく出現形「シ」として読まれること
    expect(tokens[3]).toMatchObject({ surface: 'した', pos: '動詞', reading: 'シ' });
  });

  it('Juman++ の標準出力（@曖昧候補行スキップ含む）を正しくパースできる', () => {
    const sample = [
      '吾輩 わがはい 吾輩 名詞 6 普通名詞 1 * 0 * 0 "代表表記:吾輩/わがはい"',
      '@ 吾輩 わはい 吾輩 名詞 6 普通名詞 1 * 0 * 0 "代表表記:吾輩/わはい"',
      'は は は 助詞 9 副助詞 2 * 0 * 0 NIL',
      '猫 ねこ 猫 名詞 6 普通名詞 1 * 0 * 0 "代表表記:猫/ねこ"',
      'EOS',
      '',
    ].join('\n');

    const tokens = parseJumanppOutput(sample);
    expect(tokens).toHaveLength(3);
    expect(tokens[0]).toMatchObject({ surface: '吾輩', pos: '名詞', reading: 'わがはい' });
    expect(tokens[1]).toMatchObject({ surface: 'は', pos: '助詞', reading: 'は' });
    expect(tokens[2]).toMatchObject({ surface: '猫', pos: '名詞', reading: 'ねこ' });
  });
});
