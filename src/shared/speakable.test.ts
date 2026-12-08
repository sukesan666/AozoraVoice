import { describe, expect, it } from 'vitest';
import { hasSpeakableText } from './speakable';

describe('hasSpeakableText', () => {
  it('記号だけの行は読み上げ不要と判定する', () => {
    for (const t of ['＊ ＊ ＊', '……', '――', '「……」', '　', '', '※']) {
      expect(hasSpeakableText(t)).toBe(false);
    }
  });
  it('かな・漢字・英字・数字を含む行は読み上げる', () => {
    for (const t of ['あ', '「……はい」', '本文。', 'Hello', '３']) {
      expect(hasSpeakableText(t)).toBe(true);
    }
  });
});
