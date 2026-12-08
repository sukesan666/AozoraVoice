import { describe, expect, it, vi } from 'vitest';

// Sudachi が「2行目だけ空の結果」を返す状況をまねる
vi.mock('./sudachiService', () => ({
  analyzeWithSudachi: vi.fn(async () => null),
  analyzeBatchWithSudachi: vi.fn(async (texts: string[]) =>
    texts.map((t) =>
      t === '空になる行'
        ? []
        : [{ surface: t, pos: '名詞', reading: 'テスト', normalized: t, dictionaryForm: t }],
    ),
  ),
}));

import { analyzeMorphemesBatch, setPreferredMorphemeEngine } from './morphemeService';

describe('analyzeMorphemesBatch', () => {
  it('エンジンが一部の行だけ空の結果を返しても、その行は内蔵の解析で補われる', async () => {
    setPreferredMorphemeEngine('sudachi');
    const res = await analyzeMorphemesBatch(['普通の行', '空になる行', 'constructor']);
    expect(res['普通の行'][0]).toMatchObject({ surface: '普通の行', hiragana: 'てすと' });
    expect(res['空になる行'].length).toBeGreaterThan(0);
    expect(res['空になる行'].map((t) => t.surface).join('')).toBe('空になる行');
    // 「constructor」のような特別な名前の行も取りこぼさない
    expect(Object.prototype.hasOwnProperty.call(res, 'constructor')).toBe(true);
  }, 30000);
});
