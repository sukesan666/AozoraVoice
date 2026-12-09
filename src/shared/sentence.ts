/**
 * 行（段落）の中から、語を含む1文だけを取り出す（単語帳の例文用）。
 * 文の区切りは「。！？!?」（直後の閉じかっこも文に含める）。
 * 語が見つからないときや、行が1文だけのときは行全体を返す。
 */
export function extractSentenceContaining(lineText: string, word: string): string {
  const text = lineText.trim();
  const target = word.trim();
  if (!text || !target) return text;
  const sentences = text.match(/[^。！？!?]+(?:[。！？!?]+[」』）)]*|$)/g) ?? [text];
  const parts = sentences.map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) return text;
  return parts.find((s) => s.includes(target)) ?? text;
}
