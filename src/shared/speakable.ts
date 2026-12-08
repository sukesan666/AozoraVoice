/**
 * 読み上げられる文字（文字・かな・漢字・数字）を含むかどうか。
 * 「＊ ＊ ＊」「……」「――」のような記号だけの行は音声合成エンジンが空の音声を返したり
 * エラーにしたりするため、合成せずに無音として扱う。
 */
export function hasSpeakableText(text: string | undefined | null): boolean {
  if (!text) return false;
  return /[\p{L}\p{N}]/u.test(text);
}
