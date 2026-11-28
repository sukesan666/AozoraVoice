import { describe, expect, it } from 'vitest';
import {
  applyDictionary,
  parseAozoraInlineText,
  parseAozoraPlainText,
  parseAozoraXhtml,
} from './aozoraParser';
import { BUILTIN_DEMO_TEXT } from './samples';

describe('aozoraParser', () => {
  it('ルビと注記を正しく表示用と読み上げ用に分離できる', () => {
    const result = parseAozoraInlineText(
      'メロスは激怒《げきど》した。｜邪智暴虐《じゃちぼうぎゃく》［＃「邪智暴虐」に傍点］の王。',
    );
    expect(result.displayText).toBe('メロスは激怒した。邪智暴虐の王。');
    expect(result.readingText).toBe('メロスはげきどした。じゃちぼうぎゃくの王。');
  });

  it('プレーンテキストのヘッダ・フッタ・見出し・セリフを正しく構造化できる', () => {
    const doc = parseAozoraPlainText(BUILTIN_DEMO_TEXT, { sourceType: 'sample' });
    expect(doc.title).toBe('走れメロス（冒頭サンプル）');
    expect(doc.author).toBe('太宰 治');
    expect(doc.chapters.length).toBe(1);
    expect(doc.chapters[0].title).toBe('一');

    // フッタの底本が含まれていないこと
    expect(doc.lines.some((l) => l.displayText.includes('底本'))).toBe(false);

    // 地の文とセリフが分離されていること
    const melosLine = doc.lines.find((l) => l.displayText.includes('メロスは激怒した。'));
    expect(melosLine?.type).toBe('narration');
    expect(melosLine?.readingText).toContain('げきど');

    const dialogueLine = doc.lines.find((l) => l.displayText.includes('呆れた王だ。生かして置けぬ。'));
    expect(dialogueLine?.type).toBe('dialogue');
    expect(dialogueLine?.readingText).toContain('あきれた王だ。生かして置けぬ。');
  });

  it('青空文庫XHTMLのrubyタグを正しく変換できる', () => {
    const html = `
      <html>
        <head><title>テスト</title></head>
        <body>
          <h1 class="title">羅生門</h1>
          <h2 class="author">芥川 竜之介</h2>
          <div class="main_text">
            <h4 class="naka-midashi">序</h4>
            <ruby><rb>或日</rb><rp>（</rp><rt>あるひ</rt><rp>）</rp></ruby>の暮方の事である。<br />
            「<ruby><rb>己</rb><rp>（</rp><rt>おれ</rt><rp>）</rp></ruby>は待っていた。」
          </div>
        </body>
      </html>
    `;
    const doc = parseAozoraXhtml(html, { sourceUrl: 'https://example.com/test.html' });
    expect(doc.title).toBe('羅生門');
    expect(doc.author).toBe('芥川 竜之介');
    expect(doc.chapters.length).toBe(1);
    expect(doc.lines[1].displayText).toBe('或日の暮方の事である。');
    expect(doc.lines[1].readingText).toBe('あるひの暮方の事である。');
    expect(doc.lines[2].type).toBe('dialogue');
    expect(doc.lines[2].displayText).toBe('「己は待っていた。」');
    expect(doc.lines[2].readingText).toBe('「おれは待っていた。」');
  });

  it('読み辞書を長い単語優先で適用できる', () => {
    const out = applyDictionary('太宰治と太宰の小説', [
      { id: '1', surface: '太宰', reading: 'だざい' },
      { id: '2', surface: '太宰治', reading: 'だざいおさむ' },
    ]);
    expect(out).toBe('だざいおさむとだざいの小説');
  });
});
