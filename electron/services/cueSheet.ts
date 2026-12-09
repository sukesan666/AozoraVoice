/**
 * CUE シート（章の位置を書いた目次ファイル）を生成する。
 * FLAC / WAV は章情報を埋め込めないため、このファイルで章の位置を伝える。
 * 時間は CUE の仕様どおり「分:秒:フレーム」（1秒 = 75フレーム）で書く。
 */
export function buildCueContent(params: {
  fileName: string;
  title: string;
  author: string;
  chapters: Array<{ title: string; startMs: number }>;
}): string {
  // 改行が混ざると CUE の行構造が壊れるため、空白に潰してから引用する
  const quote = (s: string) => `"${s.replace(/[\r\n]+/g, ' ').replace(/"/g, "'")}"`;
  const toCueTime = (ms: number) => {
    const clamped = Math.max(0, Math.round(ms));
    const minutes = Math.floor(clamped / 60000);
    const seconds = Math.floor((clamped % 60000) / 1000);
    const frames = Math.floor(((clamped % 1000) * 75) / 1000);
    return [minutes, seconds, frames].map((n) => String(n).padStart(2, '0')).join(':');
  };

  const lines = [
    `PERFORMER ${quote(params.author)}`,
    `TITLE ${quote(params.title)}`,
    `FILE ${quote(params.fileName)} WAVE`,
  ];
  params.chapters.forEach((chapter, i) => {
    lines.push(
      `  TRACK ${String(i + 1).padStart(2, '0')} AUDIO`,
      `    TITLE ${quote(chapter.title)}`,
      `    INDEX 01 ${toCueTime(chapter.startMs)}`,
    );
  });
  return `${lines.join('\n')}\n`;
}
