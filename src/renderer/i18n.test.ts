import { describe, expect, it } from 'vitest';
import { MENU_MESSAGES, UI_LOCALES } from '@shared/locales';
import { ALL_MESSAGES, formatMessage, JA_MESSAGES } from './i18n';

describe('i18n (10 languages)', () => {
  it('10言語が定義され、すべてのGUI辞書キーがJA辞書と完全に一致している', () => {
    expect(UI_LOCALES).toHaveLength(10);
    const jaKeys = Object.keys(JA_MESSAGES).sort();
    for (const loc of UI_LOCALES) {
      const keys = Object.keys(ALL_MESSAGES[loc.code]).sort();
      expect(keys, `GUI keys mismatch for ${loc.code}`).toEqual(jaKeys);
    }
  });

  it('10言語すべてのElectronメニュー辞書が欠損なく定義されている', () => {
    const jaMenuKeys = Object.keys(MENU_MESSAGES.ja).sort();
    for (const loc of UI_LOCALES) {
      const keys = Object.keys(MENU_MESSAGES[loc.code]).sort();
      expect(keys, `Menu keys mismatch for ${loc.code}`).toEqual(jaMenuKeys);
      expect(MENU_MESSAGES[loc.code].aboutAozora.length).toBeGreaterThan(0);
    }
  });

  it('プレースホルダ補間が複数言語で正しく動く', () => {
    expect(formatMessage('ja', 'editor.totalLines', { count: 42 })).toBe('全 42 行');
    expect(formatMessage('en', 'editor.totalLines', { count: 42 })).toBe('42 lines');
    expect(formatMessage('zh', 'editor.totalLines', { count: 42 })).toBe('共 42 行');
    expect(formatMessage('ko', 'editor.totalLines', { count: 42 })).toBe('총 42줄');
    expect(formatMessage('fr', 'editor.totalLines', { count: 42 })).toBe('42 lignes');
  });
});
