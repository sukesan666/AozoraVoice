import { describe, expect, it } from 'vitest';
import type { ExportBookRequest } from '../../src/shared/types';
import { renderBookHtml, renderBookMarkdown, renderBookPlainText } from './bookExporter';

const SAMPLE_REQ: ExportBookRequest = {
  document: {
    id: 'doc-1',
    title: '走れメロス',
    author: '太宰 治',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000035/files/1567_14913.html',
    sourceType: 'aozora-url',
    colophon: '底本：「走れメロス」新潮文庫、新潮社',
    chapters: [{ index: 1, title: '一', startLineIndex: 0 }],
    lines: [
      {
        id: 'l0',
        index: 0,
        type: 'chapter',
        chapterIndex: 1,
        character: 'ナレーター',
        displayText: '一',
        readingText: 'いち',
        translations: { en: 'Part I' },
        isParagraphEnd: true,
      },
      {
        id: 'l1',
        index: 1,
        type: 'narration',
        chapterIndex: 1,
        character: 'ナレーター',
        displayText: 'メロスは激怒した。',
        readingText: 'メロスはげきどした。',
        translations: { en: 'Melos was furious.' },
        isParagraphEnd: true,
      },
    ],
  },
  outputDir: '/tmp',
  format: 'html',
  contentMode: 'bilingual',
  translationLang: 'en',
  includeColophon: true,
};

describe('bookExporter', () => {
  it('対訳HTMLと青空文庫の奥付クレジットを正しく生成できる', () => {
    const res = renderBookHtml(SAMPLE_REQ);
    expect(res.translatedLines).toBe(2);
    expect(res.content).toContain('メロスは激怒した。');
    expect(res.content).toContain('Melos was furious.');
    expect(res.content).toContain('底本：「走れメロス」新潮文庫、新潮社');
    expect(res.content).toContain('kijyunn.html');
  });

  it('Markdownとプレーンテキストの翻訳のみ出力ができる', () => {
    const md = renderBookMarkdown({ ...SAMPLE_REQ, format: 'md', contentMode: 'translation' });
    expect(md.content).toContain('## Part I');
    expect(md.content).toContain('Melos was furious.');

    const txt = renderBookPlainText({ ...SAMPLE_REQ, format: 'txt', contentMode: 'translation' });
    expect(txt.content).toContain('【Part I】');
    expect(txt.content).toContain('Melos was furious.');
  });

  it('HTML出力でローマ字ルビと本文・翻訳フォントが正しく反映される', () => {
    const res = renderBookHtml(
      {
        ...SAMPLE_REQ,
        rubyMode: 'romaji',
        bodyFontFamily: '"Yu Mincho", serif',
        translationFontFamily: '"Georgia", serif',
      },
      {
        'メロスは激怒した。': [
          { surface: 'メロス', hiragana: 'めろす', romaji: 'merosu', pos: '名詞', hasKanji: false, isSymbol: false },
          { surface: 'は', hiragana: 'は', romaji: 'wa', pos: '助詞', hasKanji: false, isSymbol: false },
          { surface: '激怒', hiragana: 'げきど', romaji: 'gekido', pos: '名詞', hasKanji: true, isSymbol: false },
        ],
      },
    );
    expect(res.content).toContain('<ruby>メロス<rt>merosu</rt></ruby><ruby>は<rt>wa</rt></ruby><ruby>激怒<rt>gekido</rt></ruby>');
    expect(res.content).toContain('font-size: 0.78em');
    expect(res.content).toContain('"Yu Mincho", serif');
    expect(res.content).toContain('"Georgia", serif');
  });
});
