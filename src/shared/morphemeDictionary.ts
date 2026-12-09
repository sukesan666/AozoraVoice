import type { DictionaryEntry, MorphemeToken, RubyHint } from './types';

const KANJI_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF々ヶ〇]/;

const DIGRAPH_MAP: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho', しぇ: 'she',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', ちぇ: 'che',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', じぇ: 'je',
  ぢゃ: 'ja', ぢゅ: 'ju', ぢょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', ふゅ: 'fyu',
  てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
  くゎ: 'kwa', ぐゎ: 'gwa',
};

const MONOGRAPH_MAP: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
  ゎ: 'wa', ゕ: 'ka', ゖ: 'ke',
};

export function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function kanaToHepburnRomajiSimple(kana: string): string {
  const hira = katakanaToHiragana(kana);
  let out = '';

  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    const pair = hira.slice(i, i + 2);

    if (ch === 'ー') {
      const last = out[out.length - 1];
      if (last && /[aiueo]/.test(last)) {
        out += last;
      }
      continue;
    }

    if (ch === 'っ') {
      const nextPair = hira.slice(i + 1, i + 3);
      const nextRomaji = DIGRAPH_MAP[nextPair] ?? MONOGRAPH_MAP[hira[i + 1]] ?? '';
      if (nextRomaji) {
        out += nextRomaji.startsWith('ch') ? 't' : nextRomaji[0];
      }
      continue;
    }

    if (ch === 'ん') {
      const nextCh = hira[i + 1] ?? '';
      const nextRomaji = MONOGRAPH_MAP[nextCh] ?? '';
      out += nextRomaji && /^[aiueoy]/.test(nextRomaji) ? "n'" : 'n';
      continue;
    }

    if (DIGRAPH_MAP[pair]) {
      out += DIGRAPH_MAP[pair];
      i++;
      continue;
    }

    if (MONOGRAPH_MAP[ch]) {
      out += MONOGRAPH_MAP[ch];
      continue;
    }

    out += ch;
  }

  return out;
}

/** 漢字を含まない文字列なら、その読み（ひらがな）を返す。漢字を含む場合は読みが分からないので null */
function plainReading(text: string): string | null {
  return KANJI_REGEX.test(text) ? null : katakanaToHiragana(text);
}

function makePieceToken(base: MorphemeToken, surface: string, hiragana: string): MorphemeToken {
  return {
    ...base,
    surface,
    hiragana,
    romaji: kanaToHepburnRomajiSimple(hiragana),
    hasKanji: KANJI_REGEX.test(surface),
  };
}

/**
 * 読み辞書を形態素トークン列へ適用する。
 * - トークン境界をまたぐ単語（例: 2トークンに分割された固有名詞）も最長一致で1トークンへ統合して上書き
 * - reading のみ指定時: ふりがなを更新し、ローマ字は reading からヘボン式へ自動変換
 * - romaji のみ指定時: ふりがなは元のトークンを保持し、ローマ字のみ上書き
 * - 両方指定時: ふりがなは reading、ローマ字は romaji を適用
 */
export function applyDictionaryToMorphemes(
  tokens: MorphemeToken[] | undefined,
  dictionary: DictionaryEntry[],
): MorphemeToken[] | undefined {
  if (!tokens || tokens.length === 0 || dictionary.length === 0) {
    return tokens;
  }

  const validEntries = [...dictionary]
    .filter(
      (e) =>
        e.surface.trim().length > 0 &&
        (e.reading.trim().length > 0 || (e.romaji?.trim().length ?? 0) > 0),
    )
    .sort((a, b) => b.surface.length - a.surface.length);

  if (validEntries.length === 0) {
    return tokens;
  }

  // 全トークンを連結した文字列上で、各トークンの文字オフセット範囲を計算
  const fullText = tokens.map((t) => t.surface).join('');
  if (!validEntries.some((e) => fullText.includes(e.surface))) {
    return tokens;
  }

  interface MatchSpan {
    start: number;
    end: number;
    entry: DictionaryEntry;
  }

  // 非重複・最長一致優先でマッチ位置を収集
  const occupied = new Uint8Array(fullText.length);
  const matches: MatchSpan[] = [];

  for (const entry of validEntries) {
    const surface = entry.surface;
    let searchFrom = 0;
    while (searchFrom < fullText.length) {
      const idx = fullText.indexOf(surface, searchFrom);
      if (idx === -1) break;
      const end = idx + surface.length;
      let overlaps = false;
      for (let p = idx; p < end; p++) {
        if (occupied[p]) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        for (let p = idx; p < end; p++) {
          occupied[p] = 1;
        }
        matches.push({ start: idx, end, entry });
      }
      searchFrom = idx + 1;
    }
  }

  if (matches.length === 0) {
    return tokens;
  }

  matches.sort((a, b) => a.start - b.start);

  // 各トークンの開始・終了オフセットを計算
  const tokenRanges: Array<{ token: MorphemeToken; start: number; end: number }> = [];
  let cursor = 0;
  for (const token of tokens) {
    const start = cursor;
    const end = cursor + token.surface.length;
    tokenRanges.push({ token, start, end });
    cursor = end;
  }

  const result: MorphemeToken[] = [];
  let matchIdx = 0;
  let tokIdx = 0;

  while (tokIdx < tokenRanges.length) {
    const curMatch = matches[matchIdx];
    const curTok = tokenRanges[tokIdx];

    // マッチがないか、現在のトークンが次のマッチより完全に手前にある場合
    if (!curMatch || curTok.end <= curMatch.start) {
      result.push(curTok.token);
      tokIdx++;
      continue;
    }

    const entry = curMatch.entry;
    const readingTrimmed = entry.reading.trim();
    const romajiTrimmed = entry.romaji?.trim() ?? '';
    const entryHiragana = readingTrimmed ? katakanaToHiragana(readingTrimmed) : null;

    // マッチ範囲に重なる最後のトークンを先に調べる
    let lastIdx = tokIdx;
    while (lastIdx + 1 < tokenRanges.length && tokenRanges[lastIdx + 1].start < curMatch.end) {
      lastIdx++;
    }
    const lastTokPeek = tokenRanges[lastIdx];

    // トークンの途中で切る場合、切り残した部分の読みを元トークンの読みから割り出す。
    // 割り出せない（漢字の部分の読みが分からない）ときは、漢字がそのまま読みに混ざるのを防ぐため、この登録語は当てはめない。
    let prefixPiece: MorphemeToken | null = null;
    if (curTok.start < curMatch.start) {
      const cut = curMatch.start - curTok.start;
      const prefix = curTok.token.surface.slice(0, cut);
      const tail = curTok.token.surface.slice(cut);
      let tailReading: string | null = plainReading(tail);
      if (tailReading === null && curMatch.end <= curTok.end && entryHiragana !== null) {
        // 登録語がこのトークンの中に収まっている: 残り = 登録語 + 後ろの部分
        const after = curTok.token.surface.slice(curMatch.end - curTok.start);
        const afterReading = plainReading(after);
        if (afterReading !== null) tailReading = entryHiragana + afterReading;
      }
      let prefixReading: string | null = null;
      if (tailReading !== null && curTok.token.hiragana.endsWith(tailReading)) {
        prefixReading = curTok.token.hiragana.slice(0, curTok.token.hiragana.length - tailReading.length);
      }
      if (prefixReading === null) prefixReading = plainReading(prefix);
      if (prefixReading === null) {
        matchIdx++;
        continue;
      }
      prefixPiece = makePieceToken(curTok.token, prefix, prefixReading);
    }

    let suffixPiece: { token: MorphemeToken; start: number; end: number } | null = null;
    if (lastTokPeek.end > curMatch.end) {
      const cut = curMatch.end - lastTokPeek.start;
      const head = lastTokPeek.token.surface.slice(0, cut);
      const suffix = lastTokPeek.token.surface.slice(cut);
      let headReading: string | null = plainReading(head);
      if (headReading === null && entryHiragana !== null) {
        if (curMatch.start === lastTokPeek.start) {
          headReading = entryHiragana;
        } else if (curMatch.start > lastTokPeek.start) {
          // 登録語がこのトークンの中に収まっている: 頭 = 前の部分 + 登録語
          const before = lastTokPeek.token.surface.slice(0, curMatch.start - lastTokPeek.start);
          const beforeReading = plainReading(before);
          if (beforeReading !== null) headReading = beforeReading + entryHiragana;
        }
      }
      let suffixReading: string | null = null;
      if (headReading !== null && lastTokPeek.token.hiragana.startsWith(headReading)) {
        suffixReading = lastTokPeek.token.hiragana.slice(headReading.length);
      }
      if (suffixReading === null) suffixReading = plainReading(suffix);
      if (suffixReading === null) {
        matchIdx++;
        continue;
      }
      suffixPiece = {
        token: makePieceToken(lastTokPeek.token, suffix, suffixReading),
        start: curMatch.end,
        end: lastTokPeek.end,
      };
    }

    if (prefixPiece) result.push(prefixPiece);

    // マッチ範囲に重なる全トークンを収集
    const coveredTokens: MorphemeToken[] = [];
    while (tokIdx <= lastIdx) {
      coveredTokens.push(tokenRanges[tokIdx].token);
      tokIdx++;
    }

    const origHiragana = coveredTokens.map((t) => t.hiragana).join('');
    const origRomaji = coveredTokens.map((t) => t.romaji).join('');

    // マッチがトークンの途中までしか覆っていない場合、切り離した前後の
    // ピースの読みまで統合トークンに含めると読みが二重になるため差し引く
    // （例: トークン「メロスは」に「メロス」だけを当てると「めろすは＋は」になる）
    let coveredHiragana = origHiragana;
    if (prefixPiece && coveredHiragana.startsWith(prefixPiece.hiragana)) {
      coveredHiragana = coveredHiragana.slice(prefixPiece.hiragana.length);
    }
    if (suffixPiece && coveredHiragana.endsWith(suffixPiece.token.hiragana)) {
      coveredHiragana = coveredHiragana.slice(
        0,
        coveredHiragana.length - suffixPiece.token.hiragana.length,
      );
    }
    let coveredRomaji = origRomaji;
    if (prefixPiece && coveredRomaji.startsWith(prefixPiece.romaji)) {
      coveredRomaji = coveredRomaji.slice(prefixPiece.romaji.length);
    }
    if (suffixPiece && coveredRomaji.endsWith(suffixPiece.token.romaji)) {
      coveredRomaji = coveredRomaji.slice(
        0,
        coveredRomaji.length - suffixPiece.token.romaji.length,
      );
    }

    const hiragana = readingTrimmed ? katakanaToHiragana(readingTrimmed) : coveredHiragana;
    const romaji = romajiTrimmed
      ? romajiTrimmed
      : readingTrimmed
        ? kanaToHepburnRomajiSimple(readingTrimmed)
        : coveredRomaji;

    result.push({
      surface: entry.surface,
      hiragana,
      romaji,
      pos: coveredTokens[0]?.pos ?? '名詞',
      hasKanji: KANJI_REGEX.test(entry.surface),
      isSymbol: false,
    });

    // 最後のトークンがマッチ終端より後ろにはみ出している場合、後半を切り出して残す
    // （後半に後続マッチが重なる可能性があるため、未処理トークンとして差し戻す）
    if (suffixPiece) {
      tokenRanges.splice(tokIdx, 0, suffixPiece);
    }

    matchIdx++;
  }

  return result;
}

/**
 * 青空文庫の原文ルビ（rubyHints）とユーザー読み辞書を優先順位付きで形態素トークン列へ適用する。
 * 優先順位: 青空文庫の原文ルビ（最優先） ＞ ユーザー読み辞書 ＞ 形態素解析の推定
 * 適用順は「辞書 → 原文ルビ」。後から適用される原文ルビが辞書の結果を上書きする。
 */
export function applyRubyHintsAndDictionary(
  tokens: MorphemeToken[] | undefined,
  rubyHints: RubyHint[] | undefined,
  dictionary: DictionaryEntry[],
): MorphemeToken[] | undefined {
  if (!tokens || tokens.length === 0) return tokens;
  let current: MorphemeToken[] | undefined = tokens;

  if (dictionary.length > 0) {
    current = applyDictionaryToMorphemes(current, dictionary);
  }

  if (rubyHints && rubyHints.length > 0) {
    const hintEntries: DictionaryEntry[] = rubyHints.map((h, i) => ({
      id: `ruby-hint-${i}`,
      surface: h.surface,
      reading: h.reading,
    }));
    current = applyDictionaryToMorphemes(current, hintEntries);
  }

  return current;
}
