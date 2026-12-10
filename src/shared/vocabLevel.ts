/**
 * 語彙レベル（JLPT 分布ベースの難易度目安）の計算ロジック。
 *
 * ScriptEditor の作品表示と、カタログ画面の全冊レベル判定バッチで共有する。
 * 形態素トークンの列について学習者辞書（learnerDict）を引き、辞書にヒットした
 * 語の JLPT レベル分布から「そのレベルまで分かれば語彙の約9割をカバーできる」
 * レベルを推定する。JLPT タグ付きの語が1つも無い場合は null（判定不能）。
 */
import { lookupLearnerWordForToken } from './learnerDict';
import type { MorphemeToken } from './types';

export interface VocabLevelResult {
  /** 見出しレベル（JLPT の N 番号: 5=N5 が最もやさしい … 1=N1） */
  headline: number;
  /** レベル別シェア（index = JLPT番号 - 1。分母は tagged） */
  shares: number[];
  /** 辞書ヒットに対する JLPT タグ付きの割合（0-1） */
  taggedShare: number;
  /** 学習者辞書にヒットした語数 */
  hits: number;
  /** うち JLPT レベルが付いていた語数 */
  tagged: number;
  /** 記号を除いて走査したトークン総数 */
  tokenCount: number;
  /** トークンがあった行（リスト）の数 */
  countedLines: number;
}

/**
 * トークンリストの集合から語彙レベルを計算する。
 * 記号トークンは数えず、行ごとに出現するたびに数える
 * （ScriptEditor の従来計算と同一の数え方）。
 */
export function computeVocabLevel(
  tokenLists: Iterable<Iterable<MorphemeToken>>,
): VocabLevelResult | null {
  let hits = 0;
  let tagged = 0;
  let tokenCount = 0;
  let countedLines = 0;
  const counts = [0, 0, 0, 0, 0]; // counts[JLPT番号 - 1]
  for (const tokens of tokenLists) {
    let lineTokens = 0;
    for (const tok of tokens) {
      if (tok.isSymbol) continue;
      lineTokens += 1;
      tokenCount += 1;
      const info = lookupLearnerWordForToken(tok);
      if (!info) continue;
      hits += 1;
      if (info.jlpt != null) {
        tagged += 1;
        counts[info.jlpt - 1] += 1;
      }
    }
    if (lineTokens > 0) countedLines += 1;
  }
  if (tagged === 0) return null;
  const shares = counts.map((c) => c / tagged);
  let cumulative = 0;
  let headline = 1;
  for (const lv of [5, 4, 3, 2, 1]) {
    cumulative += shares[lv - 1];
    if (cumulative >= 0.9) {
      headline = lv;
      break;
    }
  }
  return {
    headline,
    shares,
    taggedShare: hits > 0 ? tagged / hits : 0,
    hits,
    tagged,
    tokenCount,
    countedLines,
  };
}
