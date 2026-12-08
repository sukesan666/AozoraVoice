import { describe, expect, it } from 'vitest';
import {
  applyDictionary,
  applyPreparedDictionaryKeepingRuby,
  filterDocumentByChapters,
  parseAozoraInlineText,
  parseAozoraPlainText,
  parseAozoraXhtml,
  prepareDictionary,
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

  it('読み上げでは原文ルビの読みを辞書で上書きせず、ルビ以外の部分には辞書を適用する', () => {
    const prepared = prepareDictionary([
      { id: '1', surface: 'おふたり', reading: 'ごにん' },
      { id: '2', surface: 'きた', reading: '来た' },
    ]);
    const out = applyPreparedDictionaryKeepingRuby(
      'おふたりがきた。',
      prepared,
      [{ surface: '御二人', reading: 'おふたり' }],
    );
    expect(out).toBe('おふたりが来た。');
  });

  it('原文ルビがなければ、読み辞書がそのまま適用される', () => {
    const prepared = prepareDictionary([{ id: '1', surface: 'ごにん', reading: '五人' }]);
    expect(applyPreparedDictionaryKeepingRuby('ごにんがきた', prepared)).toBe('五人がきた');
  });

  it('本文と照らし合わせると、ルビの付いた箇所だけを保護し、同じ文字の別の箇所には辞書が効く', () => {
    // ルビ「は」と同じ文字が別の場所にあっても、そこは保護されない
    const parsed = parseAozoraInlineText('羽《は》が生えた。はなが咲く。');
    const prepared = prepareDictionary([
      { id: '1', surface: 'はな', reading: '花' },
      { id: '2', surface: 'は', reading: 'ワ' },
    ]);
    expect(
      applyPreparedDictionaryKeepingRuby(
        parsed.readingText,
        prepared,
        parsed.rubyHints,
        parsed.displayText,
      ),
    ).toBe('はが生えた。花が咲く。');
  });

  it('同じ漢字に別々のルビが付いていても、それぞれのルビの読みを守る', () => {
    const parsed = parseAozoraInlineText('この方《かた》はあちらの方《ほう》へ行った。');
    const prepared = prepareDictionary([
      { id: '1', surface: 'かた', reading: 'カタ' },
      { id: '2', surface: 'ほう', reading: 'ホウ' },
    ]);
    expect(
      applyPreparedDictionaryKeepingRuby(
        parsed.readingText,
        prepared,
        parsed.rubyHints,
        parsed.displayText,
      ),
    ).toBe('このかたはあちらのほうへ行った。');
  });

  it('ルビのない2回目の同じ語は、ルビの読みにせず元のまま扱う', () => {
    const parsed = parseAozoraInlineText('大人《うし》と大人が来た。');
    const prepared = prepareDictionary([{ id: '1', surface: '大人', reading: 'おとな' }]);
    expect(
      applyPreparedDictionaryKeepingRuby(
        parsed.readingText,
        prepared,
        parsed.rubyHints,
        parsed.displayText,
      ),
    ).toBe('うしとおとなが来た。');
  });

  it('手で直した読みなど本文と合わない行は、ルビの読みを探して保護する', () => {
    const prepared = prepareDictionary([{ id: '1', surface: 'うし', reading: '牛' }]);
    expect(
      applyPreparedDictionaryKeepingRuby(
        'うしはいった。',
        prepared,
        [{ surface: '大人', reading: 'うし' }],
        '大人は言った。',
      ),
    ).toBe('うしはいった。');
  });

  it('章を指定すると、その章の行だけを残し、指定がなければ全行を返す', () => {
    const line = (chapterIndex: number, id: string) => ({
      id,
      index: 0,
      type: 'narration' as const,
      chapterIndex,
      character: 'ナレーター',
      displayText: id,
      readingText: id,
      isParagraphEnd: true,
    });
    const doc = {
      id: 'doc',
      title: 't',
      author: 'a',
      sourceType: 'local-file' as const,
      lines: [line(0, 'intro'), line(1, 'ch1-a'), line(1, 'ch1-b'), line(2, 'ch2')],
      chapters: [
        { index: 1, title: '一', startLineIndex: 1 },
        { index: 2, title: '二', startLineIndex: 3 },
      ],
    };

    expect(filterDocumentByChapters(doc).lines.length).toBe(4);
    const picked = filterDocumentByChapters(doc, [2, 0]);
    expect(picked.lines.map((l) => l.displayText)).toEqual(['intro', 'ch2']);
    expect(picked.chapters.length).toBe(2);
  });
});
