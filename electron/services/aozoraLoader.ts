import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import * as cheerio from 'cheerio';
import iconv from 'iconv-lite';
import { parseAozoraPlainText, parseAozoraXhtml } from '../../src/shared/aozoraParser';
import type { AozoraDocument } from '../../src/shared/types';
import { parseEpubBuffer } from './epubLoader';

/**
 * バイト列からShift_JIS(CP932)かUTF-8かを推定してデコードする
 */
function decodeJapaneseBuffer(buf: Buffer, hintHtml = false): string {
  if (hintHtml) {
    // 先頭2KBだけASCIIとして読み、charset指定を確認
    const headAscii = buf.subarray(0, 2048).toString('ascii').toLowerCase();
    if (headAscii.includes('shift_jis') || headAscii.includes('shift-jis') || headAscii.includes('sjis')) {
      return iconv.decode(buf, 'cp932');
    }
    if (headAscii.includes('utf-8') || headAscii.includes('utf8')) {
      return buf.toString('utf-8');
    }
  }

  // UTF-8としてデコードして文字化け置換文字(U+FFFD)が出なければUTF-8、出たらCP932
  const utf8Text = buf.toString('utf-8');
  if (!utf8Text.includes('\uFFFD')) {
    return utf8Text;
  }
  return iconv.decode(buf, 'cp932');
}

async function fetchBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'AozoraVoice/0.1 (+https://github.com/aozora-voice)',
    },
  });
  if (!res.ok) {
    throw new Error(`取得に失敗しました (HTTP ${res.status}): ${url}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * 青空文庫のURL（図書カードURL / XHTML URL / ZIP URL）から作品を読み込む
 */
export async function loadAozoraFromUrl(inputUrl: string): Promise<AozoraDocument> {
  const trimmedUrl = inputUrl.trim();
  if (!/^https?:\/\//i.test(trimmedUrl)) {
    throw new Error('有効な http:// または https:// のURLを入力してください。');
  }

  // ZIP直リンクの場合
  if (trimmedUrl.toLowerCase().endsWith('.zip')) {
    const zipBuf = await fetchBuffer(trimmedUrl);
    return parseAozoraZipBuffer(zipBuf, trimmedUrl);
  }

  const rawBuf = await fetchBuffer(trimmedUrl);
  const html = decodeJapaneseBuffer(rawBuf, true);

  // 図書カードページ（cardXXXX.html）だった場合は、本文XHTMLリンクを自動解決
  const $ = cheerio.load(html);
  const hasMainText = $('div.main_text').length > 0;

  if (!hasMainText) {
    let xhtmlHref: string | undefined;
    let zipHref: string | undefined;

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') ?? '';
      if (!xhtmlHref && /files\/[^"']+\.html?$/i.test(href)) {
        xhtmlHref = href;
      }
      if (!zipHref && /files\/[^"']+\.zip$/i.test(href)) {
        zipHref = href;
      }
    });

    if (xhtmlHref) {
      const resolvedUrl = new URL(xhtmlHref, trimmedUrl).toString();
      const xhtmlBuf = await fetchBuffer(resolvedUrl);
      const xhtmlText = decodeJapaneseBuffer(xhtmlBuf, true);
      return parseAozoraXhtml(xhtmlText, {
        sourceUrl: resolvedUrl,
        sourceType: 'aozora-url',
      });
    }

    if (zipHref) {
      const resolvedUrl = new URL(zipHref, trimmedUrl).toString();
      const zipBuf = await fetchBuffer(resolvedUrl);
      return parseAozoraZipBuffer(zipBuf, resolvedUrl);
    }
  }

  // 通常のXHTML本文としてパース
  return parseAozoraXhtml(html, {
    sourceUrl: trimmedUrl,
    sourceType: 'aozora-url',
  });
}

function parseAozoraZipBuffer(zipBuf: Buffer, sourceUrl: string): AozoraDocument {
  const zip = new AdmZip(zipBuf);
  const txtEntry = zip
    .getEntries()
    .find((entry) => !entry.isDirectory && entry.entryName.toLowerCase().endsWith('.txt'));

  if (!txtEntry) {
    throw new Error('ZIPファイル内にテキストファイル（.txt）が見つかりませんでした。');
  }

  // 青空文庫の公式 ZIP は Shift_JIS だが、自作の ZIP は UTF-8 のこともあるため自動で見分ける
  const text = decodeJapaneseBuffer(txtEntry.getData(), false);
  return parseAozoraPlainText(text, {
    sourceUrl,
    sourceType: 'aozora-url',
  });
}

/**
 * ローカルの .txt または .html / .zip ファイルを読み込む
 */
export async function loadLocalAozoraFile(filePath: string): Promise<AozoraDocument> {
  const ext = path.extname(filePath).toLowerCase();
  const buf = await fs.readFile(filePath);
  const baseName = path.basename(filePath, ext);

  if (ext === '.zip') {
    return parseAozoraZipBuffer(buf, filePath);
  }

  if (ext === '.epub') {
    return parseEpubBuffer(buf, filePath);
  }

  if (ext === '.html' || ext === '.htm' || ext === '.xhtml') {
    const html = decodeJapaneseBuffer(buf, true);
    return parseAozoraXhtml(html, {
      sourceUrl: filePath,
      sourceType: 'local-file',
    });
  }

  const text = decodeJapaneseBuffer(buf, false);
  // 作品名は本文の冒頭（青空文庫の書式）を優先し、なければファイル名を使う
  return parseAozoraPlainText(text, {
    fallbackTitle: baseName,
    sourceUrl: filePath,
    sourceType: 'local-file',
  });
}
