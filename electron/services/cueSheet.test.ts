import { describe, expect, it } from 'vitest';
import { buildCueContent } from './cueSheet';

describe('buildCueContent', () => {
  it('章の開始時間を CUE の分:秒:フレーム形式で書き出せる', () => {
    const cue = buildCueContent({
      fileName: 'book.flac',
      title: 'テスト作品',
      author: 'テスト作者',
      chapters: [
        { title: '第一章', startMs: 0 },
        { title: '第二章', startMs: 65500 },
      ],
    });
    expect(cue).toContain('PERFORMER "テスト作者"');
    expect(cue).toContain('TITLE "テスト作品"');
    expect(cue).toContain('FILE "book.flac" WAVE');
    expect(cue).toContain('TRACK 01 AUDIO');
    expect(cue).toContain('INDEX 01 00:00:00');
    expect(cue).toContain('TRACK 02 AUDIO');
    // 65.5秒 = 1分05秒 + 0.5秒（37.5フレーム → 37）
    expect(cue).toContain('INDEX 01 01:05:37');
  });

  it('章名の二重引用符は単一引用符に置き換える', () => {
    const cue = buildCueContent({
      fileName: 'a.wav',
      title: '題"名"',
      author: '作者',
      chapters: [{ title: '「"x"」', startMs: 0 }],
    });
    expect(cue).toContain("TITLE \"題'名'\"");
    expect(cue).toContain("TITLE \"「'x'」\"");
  });
});
