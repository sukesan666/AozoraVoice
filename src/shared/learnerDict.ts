/**
 * 学習者向け辞書（learnerDict.json）の参照モジュール。
 *
 * データ出典:
 * - 英訳グロス: JMdict © Electronic Dictionary Research and Development Group
 *   (EDRDG, https://www.edrdg.org/) — Creative Commons Attribution-ShareAlike
 * - ピッチアクセント: kanjium (https://github.com/mifunetoshiro/kanjium) —
 *   Creative Commons Attribution-ShareAlike
 * - JLPT レベル: OpenJLPT (CC BY-SA 4.0、Jonathan Waller のレベル別単語リストに基づく)
 *
 * learnerDict.json は [表記, 読み(ひらがな), 英訳, アクセント型|null, JLPT(1-5)|null]
 * のタプルの配列。JLPT は数値がそのまま N の番号（5=N5 が最もやさしい、1=N1）。
 */
import rows from './learnerDict.json';

export interface LearnerWordInfo {
  /** 英訳グロス（JMdict） */
  gloss: string;
  /** ピッチアクセント型（0=平板, 1=頭高, 2以上=その拍の直後で下がる）。無ければ null */
  pitch: number | null;
  /** JLPT レベル（1=N1 … 5=N5）。無ければ null */
  jlpt: number | null;
}

type LearnerRow = [surface: string, reading: string, gloss: string, pitch: number | null, jlpt: number | null];

// JSON モジュールの default の包み方はバンドラによって違うため、配列そのものにそろえる
const imported = rows as unknown as LearnerRow[] | { default: LearnerRow[] };
const DATA: LearnerRow[] = Array.isArray(imported) ? imported : imported.default;

/** カタカナをひらがなにそろえる（ー・ヽなどはそのまま） */
function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

interface Indexes {
  bySurfaceReading: Map<string, LearnerRow>;
  bySurface: Map<string, LearnerRow>;
  byReading: Map<string, LearnerRow>;
}

let indexes: Indexes | null = null;

function buildIndexes(): Indexes {
  if (indexes) return indexes;
  // JLPT 付き → アクセント付き → 先勝ち、の優先度で並べてから最初に現れた行を採用する
  const scored = DATA.map((row, i) => ({
    row,
    i,
    score: (row[4] != null ? 2 : 0) + (row[3] != null ? 1 : 0),
  })).sort((a, b) => b.score - a.score || a.i - b.i);
  const bySurfaceReading = new Map<string, LearnerRow>();
  const bySurface = new Map<string, LearnerRow>();
  const byReading = new Map<string, LearnerRow>();
  for (const { row } of scored) {
    const key = `${row[0]}\u0001${row[1]}`;
    if (!bySurfaceReading.has(key)) bySurfaceReading.set(key, row);
    if (!bySurface.has(row[0])) bySurface.set(row[0], row);
    if (!byReading.has(row[1])) byReading.set(row[1], row);
  }
  indexes = { bySurfaceReading, bySurface, byReading };
  return indexes;
}

function toInfo(row: LearnerRow): LearnerWordInfo {
  return { gloss: row[2], pitch: row[3], jlpt: row[4] };
}

/**
 * 表記（と読み）から学習者辞書を引く。
 * 読みはカタカナでもよい（ひらがなに直して照合する）。
 * (表記+読み) → 表記のみ → 読みのみ、の順に探し、無ければ null。
 */
/**
 * 表記から代表的な読み（ひらがな）を返す。辞書フォームの読み自動補完用。
 * 表記のみの索引で最初に採用された行の読みを返し、無ければ null。
 */
export function lookupLearnerReading(surface: string): string | null {
  const idx = buildIndexes();
  const surf = surface.trim();
  if (!surf) return null;
  const hit = idx.bySurface.get(surf);
  return hit ? hit[1] : null;
}

export function lookupLearnerWord(surface: string, reading?: string): LearnerWordInfo | null {
  const idx = buildIndexes();
  const surf = surface.trim();
  const hira = reading ? toHiragana(reading.trim()) : '';
  if (surf && hira) {
    const hit = idx.bySurfaceReading.get(`${surf}\u0001${hira}`);
    if (hit) return toInfo(hit);
  }
  if (surf) {
    const hit = idx.bySurface.get(surf);
    if (hit) return toInfo(hit);
  }
  if (hira) {
    const hit = idx.byReading.get(hira);
    if (hit) return toInfo(hit);
  }
  return null;
}

export interface LearnerTokenRef {
  surface: string;
  hiragana?: string;
  baseForm?: string;
  baseReading?: string;
}

/**
 * 形態素トークンから学習者辞書を引く（MorphemeToken がそのまま渡せる）。
 * まず出現形（表記+読み）で引き、外れたら辞書形（baseForm + その読み）で
 * 引き直す。活用形（走っ・美しかっ など）のままでは見出しに一致しないため。
 */
export function lookupLearnerWordForToken(token: LearnerTokenRef): LearnerWordInfo | null {
  const direct = lookupLearnerWord(token.surface, token.hiragana || undefined);
  if (direct) return direct;
  const base = token.baseForm?.trim() ?? '';
  if (base && base !== token.surface.trim()) {
    return lookupLearnerWord(base, token.baseReading || undefined);
  }
  return null;
}

const SMALL_KANA = new Set(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゎ']);

/** 読みを拍（モーラ）に分ける。小さい ゃゅょ 等は直前の拍にくっつく。 */
export function splitMorae(reading: string): string[] {
  const hira = toHiragana(reading);
  const morae: string[] = [];
  for (const ch of hira) {
    if (SMALL_KANA.has(ch) && morae.length > 0) {
      morae[morae.length - 1] += ch;
    } else {
      morae.push(ch);
    }
  }
  return morae;
}

/**
 * アクセント型から各拍の高低（true=高）を返す。
 * 0型: 低高高… / 1型: 高低低… / n型(n>=2): 低のあと n 拍目まで高く、そこから低。
 */
export function pitchHeights(reading: string, accent: number): boolean[] {
  const morae = splitMorae(reading);
  return morae.map((_, i) => {
    const m = i + 1; // 1始まりの拍番号
    if (accent === 0) return m >= 2;
    if (accent === 1) return m === 1;
    return m >= 2 && m <= accent;
  });
}

/**
 * グロスを先頭 maxSenses 個の意味だけに切り詰める（意味の区切りは '; '）。
 * ホバーの吹き出しなど狭い表示用。切り詰めた結果が長すぎる場合は
 * maxLength 文字で切って '…' を付ける。
 */
export function trimGlossSenses(gloss: string, maxSenses = 2, maxLength = 100): string {
  const parts = gloss.split('; ');
  let trimmed = parts.length > maxSenses ? parts.slice(0, maxSenses).join('; ') : gloss;
  if (trimmed.length > maxLength) {
    trimmed = `${trimmed.slice(0, maxLength)}…`;
  }
  return trimmed;
}
