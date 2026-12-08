import type { MorphemeToken } from '../../src/shared/types';
import { getCounterRule, type DigitOverride } from './japaneseCounterTable';

const DIGIT_KANA = ['ぜろ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const DECIMAL_DIGIT_KANA = [
  'ぜろ',
  'いち',
  'に',
  'さん',
  'よん',
  'ご',
  'ろく',
  'なな',
  'はち',
  'きゅう',
];

const LARGE_UNITS = ['', 'まん', 'おく', 'ちょう'];

/**
 * 全角数字・カンマ・小数点・マイナス記号を半角に正規化する
 */
export function normalizeNumericString(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/，/g, ',')
    .replace(/．/g, '.')
    .replace(/[－−]/g, '-')
    .trim();
}

/**
 * 算用数字表現（半角・全角、カンマ区切り、小数を含む）かどうか判定する
 */
export function isArabicNumberToken(surface: string): boolean {
  const norm = normalizeNumericString(surface);
  return /^-?\d{1,3}(?:,\d{3})*(?:\.\d+)?$/.test(norm) || /^-?\d+(?:\.\d+)?$/.test(norm);
}

/**
 * 0〜9999 の整数を日本語かな（桁読み＋音便）に変換する
 * @param n 0〜9999
 * @param allowIchiSen 1000 を「いっせん」と読むか（万以上の位で 1000万 -> いっせんまん 用）
 * @param finalOverride 末尾桁への助数詞音便オーバーライド
 */
function under10000ToKana(
  n: number,
  allowIchiSen = false,
  finalOverride?: { unitKey: number; override: DigitOverride },
): string {
  if (n === 0) return '';

  const thousands = Math.floor(n / 1000);
  const hundreds = Math.floor((n % 1000) / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;

  let out = '';

  // 千の位
  if (thousands > 0) {
    if (thousands === 1) {
      out += allowIchiSen ? 'いっせん' : 'せん';
    } else if (thousands === 3) {
      out += 'さんぜん';
    } else if (thousands === 8) {
      out += 'はっせん';
    } else {
      out += `${DIGIT_KANA[thousands]}せん`;
    }
  }

  // 百の位
  if (hundreds > 0) {
    const isLast = tens === 0 && ones === 0;
    if (isLast && finalOverride?.unitKey === 100 && finalOverride.override.numReading) {
      if (hundreds === 1) {
        out += finalOverride.override.numReading;
      } else if (hundreds === 3) {
        out += 'さんびゃっ';
      } else if (hundreds === 6) {
        out += 'ろっぴゃっ';
      } else if (hundreds === 8) {
        out += 'はっぴゃっ';
      } else {
        out += `${DIGIT_KANA[hundreds]}${finalOverride.override.numReading}`;
      }
    } else if (hundreds === 1) {
      out += 'ひゃく';
    } else if (hundreds === 3) {
      out += 'さんびゃく';
    } else if (hundreds === 6) {
      out += 'ろっぴゃく';
    } else if (hundreds === 8) {
      out += 'はっぴゃく';
    } else {
      out += `${DIGIT_KANA[hundreds]}ひゃく`;
    }
  }

  // 十の位
  if (tens > 0) {
    const isLast = ones === 0;
    const tenWord =
      isLast && finalOverride?.unitKey === 10 && finalOverride.override.numReading
        ? finalOverride.override.numReading
        : 'じゅう';
    out += tens === 1 ? tenWord : `${DIGIT_KANA[tens]}${tenWord}`;
  }

  // 一の位
  if (ones > 0) {
    if (finalOverride && finalOverride.unitKey === ones && finalOverride.override.numReading) {
      out += finalOverride.override.numReading;
    } else {
      out += DIGIT_KANA[ones];
    }
  }

  return out;
}

/**
 * 数値の末尾位キー（1〜9 / 10 / 100 / 1000 / 10000）を特定する
 */
function getTrailingPlaceKey(n: number): number {
  if (n <= 0) return 0;
  const mod10 = n % 10;
  if (mod10 !== 0) return mod10;
  if (n % 100 !== 0) return 10;
  if (n % 1000 !== 0) return 100;
  if (n % 10000 !== 0) return 1000;
  return 10000;
}

/**
 * 非負整数を日本語の桁読み（かな）に変換する
 */
export function integerToJapaneseKana(
  n: number,
  finalOverride?: { unitKey: number; override: DigitOverride },
): string {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return '';
  if (n === 0) return 'ぜろ';

  const groups: number[] = [];
  let rem = n;
  while (rem > 0) {
    groups.push(rem % 10000);
    rem = Math.floor(rem / 10000);
  }
  if (groups.length > LARGE_UNITS.length) {
    // 兆を超える巨大数は1桁ずつ読み上げ
    return String(n)
      .split('')
      .map((d) => DIGIT_KANA[Number(d)] ?? d)
      .join('');
  }

  let out = '';
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const isLowestGroup = i === 0;
    const allowIchiSen = i > 0 && g >= 1000;
    out += under10000ToKana(g, allowIchiSen, isLowestGroup ? finalOverride : undefined);
    out += LARGE_UNITS[i];
  }
  return out;
}

/**
 * 算用数字（整数・カンマ区切り・小数・全角）を日本語かなへ変換する
 */
export function numberToJapaneseKana(rawNum: string): string | null {
  if (!isArabicNumberToken(rawNum)) return null;
  const norm = normalizeNumericString(rawNum).replace(/,/g, '');

  const isNegative = norm.startsWith('-');
  const unsigned = isNegative ? norm.slice(1) : norm;
  const [intStr, fracStr] = unsigned.split('.');

  const intVal = Number(intStr);
  if (!Number.isSafeInteger(intVal)) {
    // 桁あふれ時は1桁ずつ読む
    const fallback = intStr
      .split('')
      .map((d) => DIGIT_KANA[Number(d)] ?? d)
      .join('');
    return (isNegative ? 'まいなす' : '') + fallback;
  }

  let out = isNegative ? 'まいなす' : '';
  out += integerToJapaneseKana(intVal);

  if (fracStr !== undefined && fracStr.length > 0) {
    out += 'てん';
    out += fracStr
      .split('')
      .map((d) => DECIMAL_DIGIT_KANA[Number(d)] ?? d)
      .join('');
  }

  return out;
}

/**
 * 算用数字 ＋ 助数詞（単位）を音便・特殊読み込みで日本語かなへ変換する
 */
export function numberWithCounterToKana(rawNum: string, counter: string): string | null {
  const rule = getCounterRule(counter);
  if (!rule) return null;
  if (!isArabicNumberToken(rawNum)) return null;

  const norm = normalizeNumericString(rawNum).replace(/,/g, '');

  // 小数または負数の場合は基本読み＋単位読みを連結
  if (norm.includes('.') || norm.startsWith('-')) {
    const numKana = numberToJapaneseKana(rawNum);
    return numKana ? `${numKana}${rule.defaultReading}` : null;
  }

  const intVal = Number(norm);
  if (!Number.isSafeInteger(intVal)) {
    const numKana = numberToJapaneseKana(rawNum);
    return numKana ? `${numKana}${rule.defaultReading}` : null;
  }

  // 完全特殊読み（例: 1人 -> ひとり, 20日 -> はつか, 1つ -> ひとつ）
  if (rule.specialNumbers && rule.specialNumbers[intVal]) {
    return rule.specialNumbers[intVal];
  }

  // 0 + 単位
  if (intVal === 0) {
    return `ぜろ${rule.defaultReading}`;
  }

  // 末尾の位に応じた音便・連濁上書き
  const placeKey = getTrailingPlaceKey(intVal);
  const override = rule.digitOverrides?.[placeKey];
  const unitKana = override?.unitReading ?? rule.defaultReading;
  const numKana = integerToJapaneseKana(
    intVal,
    override ? { unitKey: placeKey, override } : undefined,
  );

  return `${numKana}${unitKana}`;
}

function isPureDigits(surface: string): boolean {
  const norm = normalizeNumericString(surface);
  return /^\d+$/.test(norm);
}

/**
 * 形態素解析後のトークン列から算用数字（カンマ・小数分割含む）と直後の助数詞を検出し、
 * 日本語の桁読み＋単位音便のひらがな＆ローマ字ルビを付与する共通後処理
 */
export function applyNumericReadingsToTokens(
  tokens: MorphemeToken[],
  toRomaji: (kana: string) => string,
): MorphemeToken[] {
  const result: MorphemeToken[] = [];
  let i = 0;

  while (i < tokens.length) {
    const cur = tokens[i];

    // 1. 算用数字スパンの収集（Sudachi/kuromoji が '1', ',', '200' や '3', '.', '14' に分割する場合を結合）
    if (isArabicNumberToken(cur.surface) || isPureDigits(cur.surface)) {
      let endIdx = i;
      let combinedSurface = cur.surface;

      while (endIdx + 2 < tokens.length) {
        const sep = tokens[endIdx + 1].surface;
        const nextNum = tokens[endIdx + 2].surface;
        const normSep = normalizeNumericString(sep);

        if (
          (normSep === ',' && isPureDigits(nextNum) && normalizeNumericString(nextNum).length === 3 && !combinedSurface.includes('.') && !combinedSurface.includes('．')) ||
          (normSep === '.' && isPureDigits(nextNum) && !combinedSurface.includes('.') && !combinedSurface.includes('．'))
        ) {
          combinedSurface += sep + nextNum;
          endIdx += 2;
        } else {
          break;
        }
      }

      if (isArabicNumberToken(combinedSurface)) {
        // 2. 直後（最大2トークン結合: 例 'か'+'月', '時'+'間'）に助数詞が続くかチェック
        let matchedCounterLen = 0;
        let matchedCounterSurface = '';

        if (endIdx + 2 < tokens.length) {
          const twoUnit = tokens[endIdx + 1].surface + tokens[endIdx + 2].surface;
          if (getCounterRule(twoUnit)) {
            matchedCounterLen = 2;
            matchedCounterSurface = twoUnit;
          }
        }
        if (matchedCounterLen === 0 && endIdx + 1 < tokens.length) {
          const oneUnit = tokens[endIdx + 1].surface;
          if (getCounterRule(oneUnit)) {
            matchedCounterLen = 1;
            matchedCounterSurface = oneUnit;
          }
        }

        if (matchedCounterLen > 0) {
          const kana = numberWithCounterToKana(combinedSurface, matchedCounterSurface);
          if (kana) {
            result.push({
              surface: combinedSurface + matchedCounterSurface,
              hiragana: kana,
              romaji: toRomaji(kana),
              pos: '名詞',
              hasKanji: true,
              isSymbol: false,
            });
            i = endIdx + 1 + matchedCounterLen;
            continue;
          }
        }

        // 単位なしの算用数字
        const kana = numberToJapaneseKana(combinedSurface);
        if (kana) {
          result.push({
            surface: combinedSurface,
            hiragana: kana,
            romaji: toRomaji(kana),
            pos: '名詞',
            hasKanji: false,
            isSymbol: false,
          });
          i = endIdx + 1;
          continue;
        }
      }
    }

    result.push(cur);
    i++;
  }

  return result;
}
