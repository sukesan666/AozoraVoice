import { describe, expect, it } from 'vitest';
import { computeTextDifficulty, getKanjiLevel, isKanjiChar, needsFurigana } from './kanjiLevels';

describe('kanjiLevels', () => {
  it('classifies kanji by school grade and joyo list', () => {
    expect(getKanjiLevel('山')).toBe('kyoiku');
    expect(getKanjiLevel('鬱')).toBe('joyo');
    expect(getKanjiLevel('憂')).toBe('joyo');
    expect(getKanjiLevel('驀')).toBe('hyogai');
    expect(getKanjiLevel('頬')).toBe('joyo');
    expect(isKanjiChar('々')).toBe(false);
    expect(isKanjiChar('あ')).toBe(false);
  });

  it('decides furigana by level', () => {
    expect(needsFurigana('山道', 'all')).toBe(true);
    expect(needsFurigana('山道', 'non-kyoiku')).toBe(false);
    expect(needsFurigana('憂鬱', 'non-kyoiku')).toBe(true);
    expect(needsFurigana('憂鬱', 'non-joyo')).toBe(false);
    expect(needsFurigana('驀進', 'non-joyo')).toBe(true);
    expect(needsFurigana('ひらがな', 'all')).toBe(false);
  });

  it('rates simple text easier than dense literary text', () => {
    const easy = computeTextDifficulty([
      { displayText: 'きょうは天気がいいので、山へあそびに行きました。' },
      { displayText: 'おかあさんと、おにぎりを食べました。' },
    ]);
    const hard = computeTextDifficulty([
      {
        displayText:
          '石炭をば早や積み果てつ。中等室の卓のほとりはいと静にて、熾熱燈の光の晴れがましきも徒なり。',
      },
      { displayText: '彼は驀地に躊躇なく、蹌踉たる足取りで朦朧たる霧の中へ消えた。' },
    ]);
    expect(easy && hard).toBeTruthy();
    expect(easy!.score).toBeLessThan(hard!.score);
    expect(easy!.level).toBe(1);
    expect(hard!.level).toBeGreaterThanOrEqual(3);
    expect(computeTextDifficulty([{ displayText: '……' }])).toBeNull();
  });
});
