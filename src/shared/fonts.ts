import type { DisplaySettings, FontPresetId } from './types';

export const FONT_PRESETS: Array<{
  id: FontPresetId;
  primaryName: string;
  cssFamily: string;
}> = [
  {
    id: 'serif',
    primaryName: 'Yu Mincho',
    cssFamily: '"Yu Mincho", "BIZ UDPMincho", "Hiragino Mincho ProN", Georgia, serif',
  },
  {
    id: 'sans',
    primaryName: 'Segoe UI',
    cssFamily: '"Segoe UI", "Yu Gothic UI", "BIZ UDPGothic", "Meiryo", sans-serif',
  },
  {
    id: 'ud',
    primaryName: 'UD Digi Kyokasho N-R',
    cssFamily: '"UD Digi Kyokasho N-R", "BIZ UDPGothic", "Yu Gothic UI", sans-serif',
  },
  {
    id: 'mono',
    primaryName: 'BIZ UDGothic',
    cssFamily: '"BIZ UDGothic", "Consolas", "MS Gothic", monospace',
  },
];

function quoteFontName(name: string): string {
  const clean = name.replace(/["';{}<>]/g, '').trim();
  return clean ? `"${clean}"` : '';
}

export function resolveBodyCssFontFamily(settings: DisplaySettings): string {
  const preset = FONT_PRESETS.find((f) => f.id === settings.fontPreset) ?? FONT_PRESETS[0];
  if (settings.customBodyFont?.trim()) {
    const quoted = quoteFontName(settings.customBodyFont);
    if (quoted) return `${quoted}, ${preset.cssFamily}`;
  }
  return preset.cssFamily;
}

export function resolveTranslationCssFontFamily(settings: DisplaySettings): string {
  if (settings.translationFont?.trim()) {
    const quoted = quoteFontName(settings.translationFont);
    if (quoted) return `${quoted}, "Segoe UI", Georgia, sans-serif`;
  }
  return resolveBodyCssFontFamily(settings);
}

/** SRT の <font face="..."> に埋め込む単一フォント名 */
export function resolveBodyPrimaryFontName(settings: DisplaySettings): string {
  if (settings.customBodyFont?.trim()) {
    return settings.customBodyFont.trim();
  }
  const preset = FONT_PRESETS.find((f) => f.id === settings.fontPreset) ?? FONT_PRESETS[0];
  return preset.primaryName;
}

export function resolveTranslationPrimaryFontName(settings: DisplaySettings): string {
  if (settings.translationFont?.trim()) {
    return settings.translationFont.trim();
  }
  return resolveBodyPrimaryFontName(settings);
}
