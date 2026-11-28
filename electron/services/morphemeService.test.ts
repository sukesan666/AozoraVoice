import { describe, expect, it } from 'vitest';
import { analyzeMorphemes, kanaToHepburnRomaji } from './morphemeService';

describe('morphemeService', () => {
  it('カタカナ・ひらがなをヘボン式ローマ字に高精度変換できる', () => {
    expect(kanaToHepburnRomaji('メロス')).toBe('merosu');
    expect(kanaToHepburnRomaji('ゲキド')).toBe('gekido');
    expect(kanaToHepburnRomaji('マッチ')).toBe('matchi');
    expect(kanaToHepburnRomaji('ラーメン')).toBe('rāmen');
    expect(kanaToHepburnRomaji('しんあい')).toBe("shin'ai");
  });

  it('kuromoji形態素解析で助詞（は→wa, へ→e, を→o）と漢字読みを正確に処理できる', async () => {
    const tokens = await analyzeMorphemes('メロスは市へ走って王を倒した。');
    const waToken = tokens.find((t) => t.surface === 'は');
    const eToken = tokens.find((t) => t.surface === 'へ');
    const oToken = tokens.find((t) => t.surface === 'を');
    const kingToken = tokens.find((t) => t.surface === '王');

    expect(waToken?.romaji).toBe('wa');
    expect(eToken?.romaji).toBe('e');
    expect(oToken?.romaji).toBe('o');
    expect(kingToken?.hasKanji).toBe(true);
    expect(kingToken?.hiragana).toBe('おう');
  });
});
