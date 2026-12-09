import { describe, expect, it } from 'vitest';
import { extractSentenceContaining } from './sentence';

describe('extractSentenceContaining', () => {
  it('returns only the sentence with the word', () => {
    const line = '回顧は老人の追想談になるのが普通で、それは通例不確かである。それは当然だ。過去は一たび去って消滅する。';
    expect(extractSentenceContaining(line, '追想')).toBe(
      '回顧は老人の追想談になるのが普通で、それは通例不確かである。',
    );
    expect(extractSentenceContaining(line, '消滅')).toBe('過去は一たび去って消滅する。');
  });

  it('keeps closing quotes and falls back to the whole line', () => {
    expect(extractSentenceContaining('「行くよ。」と彼は言った。雨だ。', '彼')).toBe('と彼は言った。');
    expect(extractSentenceContaining('「行くよ。」と彼は言った。雨だ。', '行く')).toBe('「行くよ。」');
    expect(extractSentenceContaining('一文だけの行', '文')).toBe('一文だけの行');
    expect(extractSentenceContaining('一つ目。二つ目。', 'ない')).toBe('一つ目。二つ目。');
  });
});
