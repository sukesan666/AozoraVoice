/**
 * 日本語の助数詞（単位）読み・音便・連濁ルールテーブル
 * ルールを追加したい場合は COUNTER_RULES に1エントリ追加するだけで反映されます。
 */

export interface DigitOverride {
  /** 末尾桁の数詞読みの上書き（例: 1 -> 'いっ', 4 -> 'よ', 7 -> 'しち'） */
  numReading?: string;
  /** 単位側の読みの上書き（例: 'ほん' -> 'ぽん' / 'ぼん'） */
  unitReading?: string;
}

export interface CounterRule {
  /** 基本の単位読み（ひらがな） */
  defaultReading: string;
  /** 数値全体の完全特殊読み（例: 1人 -> ひとり, 20日 -> はつか） */
  specialNumbers?: Record<number, string>;
  /** 末尾の位（1〜9, 10, 100, 1000, 10000）に対する音便・連濁・数詞読み上書き */
  digitOverrides?: Record<number, DigitOverride>;
}

/** は行助数詞（本・匹・杯・分など）：1/6/8/10/100 で促音＋半濁音、3/1000 で連濁（濁音） */
function hRowRule(
  base: string,
  voiced: string,
  semiVoiced: string,
  extra?: Partial<CounterRule>,
): CounterRule {
  return {
    defaultReading: base,
    digitOverrides: {
      1: { numReading: 'いっ', unitReading: semiVoiced },
      3: { unitReading: voiced },
      6: { numReading: 'ろっ', unitReading: semiVoiced },
      8: { numReading: 'はっ', unitReading: semiVoiced },
      10: { numReading: 'じゅっ', unitReading: semiVoiced },
      100: { numReading: 'ひゃっ', unitReading: semiVoiced },
      1000: { unitReading: voiced },
      ...(extra?.digitOverrides ?? {}),
    },
    ...(extra?.specialNumbers ? { specialNumbers: extra.specialNumbers } : {}),
  };
}

/** か行助数詞（個・回・階・軒・件など）：1/6/8/10/100 で促音化 */
function kRowRule(
  base: string,
  voiced?: string,
  extra?: Partial<CounterRule>,
): CounterRule {
  const digitOverrides: Record<number, DigitOverride> = {
    1: { numReading: 'いっ' },
    6: { numReading: 'ろっ' },
    8: { numReading: 'はっ' },
    10: { numReading: 'じゅっ' },
    100: { numReading: 'ひゃっ' },
    ...(extra?.digitOverrides ?? {}),
  };
  if (voiced) {
    digitOverrides[3] = { unitReading: voiced };
  }
  return {
    defaultReading: base,
    digitOverrides,
    ...(extra?.specialNumbers ? { specialNumbers: extra.specialNumbers } : {}),
  };
}

/** さ行助数詞（冊・歳・足・章など）：1/8/10 で促音化 */
function sRowRule(
  base: string,
  voiced?: string,
  extra?: Partial<CounterRule>,
): CounterRule {
  const digitOverrides: Record<number, DigitOverride> = {
    1: { numReading: 'いっ' },
    8: { numReading: 'はっ' },
    10: { numReading: 'じゅっ' },
    ...(extra?.digitOverrides ?? {}),
  };
  if (voiced) {
    digitOverrides[3] = { unitReading: voiced };
  }
  return {
    defaultReading: base,
    digitOverrides,
    ...(extra?.specialNumbers ? { specialNumbers: extra.specialNumbers } : {}),
  };
}

/** た行助数詞（頭・通・着など）：1/8/10 で促音化 */
function tRowRule(base: string, extra?: Partial<CounterRule>): CounterRule {
  return {
    defaultReading: base,
    digitOverrides: {
      1: { numReading: 'いっ' },
      8: { numReading: 'はっ' },
      10: { numReading: 'じゅっ' },
      ...(extra?.digitOverrides ?? {}),
    },
    ...(extra?.specialNumbers ? { specialNumbers: extra.specialNumbers } : {}),
  };
}

/** 助数詞のルールを取り出す（「constructor」などの名前がルール扱いされないよう、表に載っているものだけ） */
export function getCounterRule(counter: string): CounterRule | undefined {
  return Object.prototype.hasOwnProperty.call(COUNTER_RULES, counter) ? COUNTER_RULES[counter] : undefined;
}

export const COUNTER_RULES: Record<string, CounterRule> = {
  // === 特殊読みが多い定番助数詞 ===
  人: {
    defaultReading: 'にん',
    specialNumbers: {
      1: 'ひとり',
      2: 'ふたり',
    },
    digitOverrides: {
      4: { numReading: 'よ' },
    },
  },
  日: {
    defaultReading: 'にち',
    specialNumbers: {
      1: 'ついたち',
      2: 'ふつか',
      3: 'みっか',
      4: 'よっか',
      5: 'いつか',
      6: 'むいか',
      7: 'なのか',
      8: 'ようか',
      9: 'ここのか',
      10: 'とおか',
      14: 'じゅうよっか',
      20: 'はつか',
      24: 'にじゅうよっか',
    },
    digitOverrides: {
      4: { numReading: 'よっ', unitReading: 'か' },
      9: { numReading: 'く' },
    },
  },
  月: {
    defaultReading: 'がつ',
    digitOverrides: {
      4: { numReading: 'し' },
      7: { numReading: 'しち' },
      9: { numReading: 'く' },
    },
  },
  時: {
    defaultReading: 'じ',
    digitOverrides: {
      4: { numReading: 'よ' },
      7: { numReading: 'しち' },
      9: { numReading: 'く' },
    },
  },
  分: {
    defaultReading: 'ふん',
    digitOverrides: {
      1: { numReading: 'いっ', unitReading: 'ぷん' },
      3: { unitReading: 'ぷん' },
      4: { numReading: 'よん', unitReading: 'ぷん' },
      6: { numReading: 'ろっ', unitReading: 'ぷん' },
      8: { numReading: 'はっ', unitReading: 'ぷん' },
      10: { numReading: 'じゅっ', unitReading: 'ぷん' },
      100: { numReading: 'ひゃっ', unitReading: 'ぷん' },
      1000: { unitReading: 'ぷん' },
      10000: { unitReading: 'ぷん' },
    },
  },
  秒: {
    defaultReading: 'びょう',
  },
  年: {
    defaultReading: 'ねん',
    digitOverrides: {
      4: { numReading: 'よ' },
    },
  },
  つ: {
    defaultReading: 'つ',
    specialNumbers: {
      1: 'ひとつ',
      2: 'ふたつ',
      3: 'みっつ',
      4: 'よっつ',
      5: 'いつつ',
      6: 'むっつ',
      7: 'ななつ',
      8: 'やっつ',
      9: 'ここのつ',
      10: 'とお',
    },
  },

  // === は行助数詞 ===
  本: hRowRule('ほん', 'ぼん', 'ぽん'),
  匹: hRowRule('ひき', 'びき', 'ぴき'),
  杯: hRowRule('はい', 'ばい', 'ぱい'),
  // 3泊（さんぱく）・3発（さんぱつ）は濁らず半濁音になる
  泊: hRowRule('はく', 'ぱく', 'ぱく'),
  発: hRowRule('はつ', 'ぱつ', 'ぱつ'),
  票: hRowRule('ひょう', 'びょう', 'ぴょう'),
  篇: hRowRule('へん', 'べん', 'ぺん'),
  編: hRowRule('へん', 'べん', 'ぺん'),

  // === か行助数詞 ===
  個: kRowRule('こ'),
  回: kRowRule('かい'),
  階: kRowRule('かい', 'がい'),
  軒: kRowRule('けん', 'げん'),
  件: kRowRule('けん'),
  巻: kRowRule('かん'),
  曲: kRowRule('きょく'),
  局: kRowRule('きょく'),
  課: kRowRule('か'),
  か月: kRowRule('かげつ'),
  ヶ月: kRowRule('かげつ'),
  カ月: kRowRule('かげつ'),

  // === さ行助数詞 ===
  冊: sRowRule('さつ'),
  歳: sRowRule('さい', undefined, { specialNumbers: { 20: 'はたち' } }),
  才: sRowRule('さい', undefined, { specialNumbers: { 20: 'はたち' } }),
  足: sRowRule('そく', 'ぞく'),
  章: sRowRule('しょう'),
  節: sRowRule('せつ'),
  席: sRowRule('せき'),
  戦: sRowRule('せん'),
  週: sRowRule('しゅう'),
  週間: sRowRule('しゅうかん'),

  // === た行助数詞 ===
  頭: tRowRule('とう'),
  通: tRowRule('つう'),
  着: tRowRule('ちゃく'),
  点: tRowRule('てん'),
  丁: tRowRule('ちょう'),
  丁目: tRowRule('ちょうめ'),

  // === 音便がほぼない主要助数詞 ===
  円: { defaultReading: 'えん' },
  銭: { defaultReading: 'せん', digitOverrides: { 1: { numReading: 'いっ' }, 8: { numReading: 'はっ' }, 10: { numReading: 'じゅっ' } } },
  枚: { defaultReading: 'まい' },
  番: { defaultReading: 'ばん' },
  台: { defaultReading: 'だい' },
  名: { defaultReading: 'めい' },
  度: { defaultReading: 'ど' },
  羽: { defaultReading: 'わ' },
  組: { defaultReading: 'くみ' },
  割: { defaultReading: 'わり' },
  行: { defaultReading: 'ぎょう' },
  頁: { defaultReading: 'ぺーじ' },
  ページ: { defaultReading: 'ぺーじ' },
  時間: {
    defaultReading: 'じかん',
    digitOverrides: {
      4: { numReading: 'よ' },
      9: { numReading: 'く' },
    },
  },
  '%': { defaultReading: 'ぱーせんと' },
  '％': { defaultReading: 'ぱーせんと' },
};
