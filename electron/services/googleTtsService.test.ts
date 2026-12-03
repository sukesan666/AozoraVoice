import { describe, expect, it } from 'vitest';
import { getGoogleTtsVoices, splitTextForGoogleTts } from './googleTtsService';

describe('googleTtsService', () => {
  it('200文字制限を超える長文を句読点優先で自然に分割できる', () => {
    const longText = 'メロスは激怒した。'.repeat(25); // 225文字
    const chunks = splitTextForGoogleTts(longText, 180);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(180);
    }
    expect(chunks.join('')).toBe(longText);
  });

  it('日本語・英語を含む多言語ボイス一覧を返す', () => {
    const voices = getGoogleTtsVoices();
    expect(voices.some((v) => v.id === 'ja')).toBe(true);
    expect(voices.some((v) => v.id === 'en-US')).toBe(true);
  });
});
