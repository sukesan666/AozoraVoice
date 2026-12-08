import path from 'node:path';
import kuromoji, { type IpadicFeatures, type Tokenizer } from 'kuromoji';
import type { MorphemeEnginePreference, MorphemeToken } from '../../src/shared/types';
import {
  analyzeBatchWithExtraEngine,
  type GenericRawToken,
} from './extraMorphemeEngines';
import { applyNumericReadingsToTokens } from './japaneseNumberReading';
import {
  analyzeBatchWithSudachi,
  analyzeWithSudachi,
  type SudachiRawToken,
} from './sudachiService';

let tokenizerPromise: Promise<Tokenizer<IpadicFeatures>> | null = null;
const analysisCache = new Map<string, MorphemeToken[]>();
let preferredMorphemeEngine: MorphemeEnginePreference = 'sudachi';
// エンジン切り替えや辞書導入のたびに増える番号。
// 切り替え前に始まった解析の結果を、切り替え後のキャッシュに混ぜないために使う。
let cacheGeneration = 0;

function cacheSet(generation: number, text: string, tokens: MorphemeToken[]) {
  if (generation !== cacheGeneration) return;
  if (analysisCache.size > 10000) analysisCache.clear();
  analysisCache.set(text, tokens);
}

export function getPreferredMorphemeEngine(): MorphemeEnginePreference {
  return preferredMorphemeEngine;
}

export function setPreferredMorphemeEngine(engine: MorphemeEnginePreference) {
  if (preferredMorphemeEngine !== engine) {
    preferredMorphemeEngine = engine;
    analysisCache.clear();
    cacheGeneration++;
  }
}

export function clearMorphemeCache() {
  analysisCache.clear();
  cacheGeneration++;
}

const KANJI_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF々ヶ〇]/;
const SYMBOL_ONLY_REGEX = /^[\s、。，．・！？!?「」『』（）()［］[\]【】…―ー\-—,.:"';/\\]+$/;

const DIGRAPH_MAP: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho', しぇ: 'she',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', ちぇ: 'che',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', じぇ: 'je',
  ぢゃ: 'ja', ぢゅ: 'ju', ぢょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', ふゅ: 'fyu',
  てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
  つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso',
};

const MONOGRAPH_MAP: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa',
};

const MACRON_MAP: Record<string, string> = {
  a: 'ā',
  i: 'ī',
  u: 'ū',
  e: 'ē',
  o: 'ō',
};

export function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

/**
 * ひらがな・カタカナをヘボン式ローマ字へ高精度変換する
 */
export function kanaToHepburnRomaji(kanaInput: string): string {
  const hira = katakanaToHiragana(kanaInput);
  let out = '';

  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    const pair = hira.slice(i, i + 2);

    // 促音（っ）
    if (ch === 'っ') {
      const nextPair = hira.slice(i + 1, i + 3);
      const nextRomaji = DIGRAPH_MAP[nextPair] ?? MONOGRAPH_MAP[hira[i + 1] ?? ''] ?? '';
      if (nextRomaji.startsWith('ch')) {
        out += 't';
      } else if (nextRomaji && /^[a-z]/.test(nextRomaji) && !/^[aeiou]/.test(nextRomaji)) {
        out += nextRomaji[0];
      }
      continue;
    }

    // 長音記号（ー）
    if (ch === 'ー') {
      const last = out[out.length - 1];
      if (last && MACRON_MAP[last]) {
        out = out.slice(0, -1) + MACRON_MAP[last];
      }
      continue;
    }

    // 撥音（ん）：直後が母音またはyのときは n' にして区切りを明確化
    if (ch === 'ん') {
      const nextCh = hira[i + 1] ?? '';
      const nextRomaji = MONOGRAPH_MAP[nextCh] ?? '';
      if (nextRomaji && /^[aiueoy]/.test(nextRomaji)) {
        out += "n'";
      } else {
        out += 'n';
      }
      continue;
    }

    // 2文字拗音
    if (DIGRAPH_MAP[pair]) {
      out += DIGRAPH_MAP[pair];
      i++;
      continue;
    }

    // 1文字かな
    if (MONOGRAPH_MAP[ch]) {
      out += MONOGRAPH_MAP[ch];
      continue;
    }

    out += ch;
  }

  return out;
}

function resolveKuromojiDictPath(): string {
  const pkgPath = require.resolve('kuromoji/package.json');
  return path.join(path.dirname(pkgPath), 'dict').replace(/app\.asar([/\\])/, 'app.asar.unpacked$1');
}

function getTokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  if (!tokenizerPromise) {
    const dicPath = resolveKuromojiDictPath();
    tokenizerPromise = new Promise((resolve, reject) => {
      kuromoji.builder({ dicPath }).build((err, tokenizer) => {
        if (err || !tokenizer) {
          tokenizerPromise = null;
          reject(err ?? new Error('kuromoji 辞書の読み込みに失敗しました。'));
          return;
        }
        resolve(tokenizer);
      });
    });
  }
  return tokenizerPromise;
}

export function sudachiTokensToMorphemes(rawTokens: SudachiRawToken[]): MorphemeToken[] {
  const mapped: MorphemeToken[] = rawTokens.map((t) => {
    const surface = t.surface;
    const isSymbol =
      t.pos === '補助記号' || t.pos === '記号' || t.pos === '空白' || SYMBOL_ONLY_REGEX.test(surface);
    const hasKanji = KANJI_REGEX.test(surface);

    if (isSymbol) {
      return {
        surface,
        hiragana: surface,
        romaji: surface,
        pos: t.pos,
        hasKanji: false,
        isSymbol: true,
      };
    }

    const readingKana =
      t.reading && t.reading !== '*' ? katakanaToHiragana(t.reading) : katakanaToHiragana(surface);

    let romaji: string;
    if (t.pos === '助詞' && surface === 'は') {
      romaji = 'wa';
    } else if (t.pos === '助詞' && surface === 'へ') {
      romaji = 'e';
    } else if (t.pos === '助詞' && surface === 'を') {
      romaji = 'o';
    } else {
      romaji = kanaToHepburnRomaji(readingKana);
    }

    return {
      surface,
      hiragana: readingKana,
      romaji,
      pos: t.pos,
      hasKanji,
      isSymbol: false,
    };
  });

  return applyNumericReadingsToTokens(mapped, kanaToHepburnRomaji);
}

function kuromojiTokensToMorphemes(rawTokens: IpadicFeatures[]): MorphemeToken[] {
  const tokens: MorphemeToken[] = rawTokens.map((t) => {
    const surface = t.surface_form;
    const isSymbol = t.pos === '記号' || SYMBOL_ONLY_REGEX.test(surface);
    const hasKanji = KANJI_REGEX.test(surface);

    if (isSymbol) {
      return {
        surface,
        hiragana: surface,
        romaji: surface,
        pos: t.pos,
        hasKanji: false,
        isSymbol: true,
      };
    }

    // ひらがな読み
    const readingKana =
      t.reading && t.reading !== '*' ? katakanaToHiragana(t.reading) : katakanaToHiragana(surface);

    // 助詞の発音補正（は→wa、へ→e、を→o）
    let romaji: string;
    if (t.pos === '助詞' && surface === 'は') {
      romaji = 'wa';
    } else if (t.pos === '助詞' && surface === 'へ') {
      romaji = 'e';
    } else if (t.pos === '助詞' && surface === 'を') {
      romaji = 'o';
    } else {
      // pronunciation があれば優先しつつ、長音（ー）が自然に出る場合は活用
      const pronSource =
        t.pronunciation && t.pronunciation !== '*' ? t.pronunciation : readingKana;
      romaji = kanaToHepburnRomaji(pronSource);
    }

    return {
      surface,
      hiragana: readingKana,
      romaji,
      pos: t.pos,
      hasKanji,
      isSymbol: false,
    };
  });

  return applyNumericReadingsToTokens(tokens, kanaToHepburnRomaji);
}

export function genericTokensToMorphemes(rawTokens: GenericRawToken[]): MorphemeToken[] {
  const mapped: MorphemeToken[] = rawTokens.map((t) => {
    const surface = t.surface;
    const isSymbol =
      t.pos === '補助記号' ||
      t.pos === '記号' ||
      t.pos === '特殊' ||
      t.pos === '空白' ||
      t.pos === 'PUNCT' ||
      SYMBOL_ONLY_REGEX.test(surface);
    const hasKanji = KANJI_REGEX.test(surface);

    if (isSymbol) {
      return {
        surface,
        hiragana: surface,
        romaji: surface,
        pos: t.pos,
        hasKanji: false,
        isSymbol: true,
      };
    }

    const readingKana =
      t.reading && t.reading !== '*' ? katakanaToHiragana(t.reading) : katakanaToHiragana(surface);

    let romaji: string;
    if (t.pos === '助詞' && surface === 'は') {
      romaji = 'wa';
    } else if (t.pos === '助詞' && surface === 'へ') {
      romaji = 'e';
    } else if (t.pos === '助詞' && surface === 'を') {
      romaji = 'o';
    } else {
      const pronSource =
        t.pronunciation && t.pronunciation !== '*' ? t.pronunciation : readingKana;
      romaji = kanaToHepburnRomaji(pronSource);
    }

    return {
      surface,
      hiragana: readingKana,
      romaji,
      pos: t.pos,
      hasKanji,
      isSymbol: false,
    };
  });

  return applyNumericReadingsToTokens(mapped, kanaToHepburnRomaji);
}

/**
 * 1文を形態素解析して、ふりがな・ヘボン式ローマ字付きのトークン配列に変換する
 * 選択中のエンジン（Sudachi / Vibrato / Lindera / Juman++ / GiNZA）を優先使用し、未導入時は kuromoji へ自動フォールバック
 */
export async function analyzeMorphemes(text: string): Promise<MorphemeToken[]> {
  const cached = analysisCache.get(text);
  if (cached) return cached;
  const generation = cacheGeneration;

  // 1. 常駐 Sudachi プロセス
  if (preferredMorphemeEngine === 'sudachi') {
    const sudachiRaw = await analyzeWithSudachi(text);
    if (sudachiRaw && sudachiRaw.length > 0) {
      const tokens = sudachiTokensToMorphemes(sudachiRaw);
      cacheSet(generation, text, tokens);
      return tokens;
    }
  } else if (
    preferredMorphemeEngine === 'vibrato' ||
    preferredMorphemeEngine === 'lindera' ||
    preferredMorphemeEngine === 'ginza'
  ) {
    const extraBatch = await analyzeBatchWithExtraEngine(preferredMorphemeEngine, [text]);
    if (extraBatch && extraBatch[0] && extraBatch[0].length > 0) {
      const tokens = genericTokensToMorphemes(extraBatch[0]);
      cacheSet(generation, text, tokens);
      return tokens;
    }
  }

  // 2. フォールバック: 内蔵 kuromoji
  const tokenizer = await getTokenizer();
  const mergedTokens = kuromojiTokensToMorphemes(tokenizer.tokenize(text));
  // メモリ肥大防止（最大10000文キャッシュ）
  cacheSet(generation, text, mergedTokens);
  return mergedTokens;
}

export async function analyzeMorphemesBatch(
  texts: string[],
): Promise<Record<string, MorphemeToken[]>> {
  const uniqueTexts = Array.from(new Set(texts.filter((t) => t.trim().length > 0)));
  // 本文が「__proto__」などの語でも普通のキーとして扱えるよう、素の表を使う
  const result: Record<string, MorphemeToken[]> = Object.create(null);
  const uncached: string[] = [];

  for (const text of uniqueTexts) {
    const cached = analysisCache.get(text);
    if (cached) {
      result[text] = cached;
    } else {
      uncached.push(text);
    }
  }

  if (uncached.length === 0) {
    return result;
  }
  const generation = cacheGeneration;

  // 選択中の常駐エンジン（Sudachi / Vibrato / Lindera / Juman++ / GiNZA）で一括解析
  if (preferredMorphemeEngine === 'sudachi') {
    const sudachiBatch = await analyzeBatchWithSudachi(uncached);
    if (sudachiBatch && sudachiBatch.length === uncached.length) {
      for (let i = 0; i < uncached.length; i++) {
        const text = uncached[i];
        const raw = sudachiBatch[i] ?? [];
        // 空の結果になった行は、あとで内蔵 kuromoji で補う
        if (raw.length === 0) continue;
        const tokens = sudachiTokensToMorphemes(raw);
        cacheSet(generation, text, tokens);
        result[text] = tokens;
      }
    }
  } else if (
    preferredMorphemeEngine === 'vibrato' ||
    preferredMorphemeEngine === 'lindera' ||
    preferredMorphemeEngine === 'ginza'
  ) {
    const extraBatch = await analyzeBatchWithExtraEngine(preferredMorphemeEngine, uncached);
    if (extraBatch && extraBatch.length === uncached.length) {
      for (let i = 0; i < uncached.length; i++) {
        const text = uncached[i];
        const raw = extraBatch[i] ?? [];
        // 空の結果になった行は、あとで内蔵 kuromoji で補う
        if (raw.length === 0) continue;
        const tokens = genericTokensToMorphemes(raw);
        cacheSet(generation, text, tokens);
        result[text] = tokens;
      }
    }
  }

  // 選択中のエンジンで1行も解析できなかったときは全行、一部だけ空だったときはその行だけを kuromoji で解析する
  const kuromojiTargets = uncached.filter((t) => !Object.prototype.hasOwnProperty.call(result, t));

  // Sudachi 未導入・失敗時は内蔵 kuromoji へフォールバック
  // メインプロセスのイベントループ（ウィンドウ描画・IPC応答）をブロックしないよう10行ごとに譲る
  if (kuromojiTargets.length === 0) return result;
  const tokenizer = await getTokenizer();
  for (let i = 0; i < kuromojiTargets.length; i++) {
    const text = kuromojiTargets[i];
    const tokens = kuromojiTokensToMorphemes(tokenizer.tokenize(text));
    cacheSet(generation, text, tokens);
    result[text] = tokens;
    if ((i + 1) % 10 === 0 && i + 1 < kuromojiTargets.length) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  }
  return result;
}
