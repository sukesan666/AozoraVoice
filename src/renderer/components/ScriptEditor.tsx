import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  Globe,
  HelpCircle,
  Languages,
  ListMusic,
  Loader2,
  BookMarked,
  Maximize2,
  Mic,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Repeat1,
  RotateCcw,
  Save,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { applyPreparedDictionaryKeepingRuby, prepareDictionary } from '@shared/aozoraParser';
import {
  applyDictionaryToMorphemes,
  applyRubyHintsAndDictionary,
} from '@shared/morphemeDictionary';
import {
  FONT_PRESETS,
  resolveBodyCssFontFamily,
  resolveTranslationCssFontFamily,
} from '@shared/fonts';
import { getLocalizedCharacterName } from '@shared/ttsEngineLocales';
import { computeVocabLevel } from '@shared/vocabLevel';
import { lookupLearnerWordForToken, trimGlossSenses } from '@shared/learnerDict';
import {
  computeTextDifficulty,
  isFuriganaLevel,
  needsFurigana,
  type FuriganaLevel,
} from '@shared/kanjiLevels';
import type {
  AozoraDocument,
  CastCharacter,
  DictionaryEntry,
  DisplaySettings,
  FontPresetId,
  FontSizeId,
  MorphemeToken,
  PracticeMode,
  ReadingDisplayMode,
  ScriptLine,
  SleepTimerMode,
  ThemeId,
  WorkLevelInfo,
} from '@shared/types';
import { UI_LOCALES, useI18n, type UiLocale } from '../i18n';

interface ScriptEditorProps {
  document: AozoraDocument | null;
  dictionary: DictionaryEntry[];
  displaySettings: DisplaySettings;
  onDisplaySettingsChange: (next: DisplaySettings) => void;
  characters: CastCharacter[];
  speechSource: 'original' | 'translation';
  onSpeechSourceChange: (source: 'original' | 'translation') => void;
  playingIndex: number | null;
  bookmarkIndex: number | null;
  synthesizingIndex: number | null;
  isContinuousPlaying: boolean;
  isPaused: boolean;
  repeatSingleLine: boolean;
  onToggleRepeatSingleLine: () => void;
  onPlaySingleLine: (index: number) => void;
  onStartContinuous: (startIndex: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  onSleepTimerChange: (mode: SleepTimerMode) => void;
  compactMode: boolean;
  onToggleCompactMode: () => void;
  practiceMode: PracticeMode;
  onPracticeModeChange: (mode: PracticeMode) => void;
  onUpdateLineReading: (lineId: string, customReading: string | undefined) => void;
  onUpdateLineTranslation: (lineId: string, lang: string, text: string) => void;
  onUpdateLineCharacter: (lineId: string, character: string) => void;
  onOpenExportModal: () => void;
  hasUnsavedChanges: boolean;
  savingLibrary: boolean;
  loadingDoc?: boolean;
  morphemeRevision?: number;
  onSaveToLibrary: () => void;
  onOpenHelp: () => void;
  vocabCount: number;
  onOpenVocab: () => void;
  onOpenExternalUrl?: (url: string) => void;
}

/**
 * 解析結果の表から、その行の結果だけを取り出す。
 * 本文がちょうど「constructor」などの語のとき、表に元からある仕組みを結果と取り違えて画面が壊れるのを防ぐ。
 */
function lookupTokens(
  map: Record<string, MorphemeToken[]>,
  text: string,
): MorphemeToken[] | undefined {
  return Object.prototype.hasOwnProperty.call(map, text) ? map[text] : undefined;
}

const LEGACY_FONT_SCALE: Record<FontSizeId, number> = {
  sm: 90,
  base: 100,
  lg: 110,
  xl: 130,
};

interface FontPxSizes {
  chapter: number;
  body: number;
  sub: number;
}

const TRANSLATION_LANGS = [
  { code: 'en', label: 'English (EN)' },
  { code: 'zh', label: '简体中文 (ZH)' },
  { code: 'ko', label: '한국어 (KO)' },
  { code: 'fr', label: 'Français (FR)' },
  { code: 'es', label: 'Español (ES)' },
  { code: 'de', label: 'Deutsch (DE)' },
  { code: 'it', label: 'Italiano (IT)' },
  { code: 'pt', label: 'Português (PT)' },
];

const READING_MODES: Array<{ id: ReadingDisplayMode; label: string }> = [
  { id: 'plain', label: '読み: 通常テキスト' },
  { id: 'romaji-ruby', label: '読み: ローマ字ルビ（形態素）' },
  { id: 'furigana', label: '読み: ふりがなルビ（形態素）' },
  { id: 'romaji-line', label: '読み: ローマ字文（形態素）' },
];

export const ScriptEditor: React.FC<ScriptEditorProps> = ({
  document,
  dictionary,
  displaySettings,
  onDisplaySettingsChange,
  characters,
  speechSource,
  onSpeechSourceChange,
  playingIndex,
  bookmarkIndex,
  synthesizingIndex,
  isContinuousPlaying,
  isPaused,
  repeatSingleLine,
  onToggleRepeatSingleLine,
  onPlaySingleLine,
  onStartContinuous,
  onTogglePause,
  onStop,
  sleepTimerMode,
  sleepRemainingSec,
  onSleepTimerChange,
  compactMode,
  onToggleCompactMode,
  practiceMode,
  onPracticeModeChange,
  onUpdateLineReading,
  onUpdateLineTranslation,
  onUpdateLineCharacter,
  onOpenExportModal,
  hasUnsavedChanges,
  savingLibrary,
  loadingDoc = false,
  morphemeRevision = 0,
  onSaveToLibrary,
  onOpenHelp,
  vocabCount,
  onOpenVocab,
  onOpenExternalUrl,
}) => {
  const { locale, setLocale, t } = useI18n();
  // 学習者向けの新しい文言は日本語と英語のみ。それ以外の言語では英語で表示する
  const tl = (ja: string, en: string) => (locale === 'ja' ? ja : en);
  const [editingReadingId, setEditingReadingId] = useState<string | null>(null);
  const [readingDraft, setReadingDraft] = useState('');
  const [editingTranslationId, setEditingTranslationId] = useState<string | null>(null);
  const [translationDraft, setTranslationDraft] = useState('');
  const [morphemeMap, setMorphemeMap] = useState<Record<string, MorphemeToken[]>>({});
  const morphemeMapRef = useRef<Record<string, MorphemeToken[]>>(morphemeMap);
  morphemeMapRef.current = morphemeMap;
  const [analyzingMorphemes, setAnalyzingMorphemes] = useState(false);
  // 語彙レベル（全文・確定値）の保存用: 解析中フラグの立ち下がり検出と同一作品への重複保存防止
  const prevAnalyzingRef = useRef(false);
  const levelSavedKeyRef = useRef<string | null>(null);
  const [morphemeProgress, setMorphemeProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [systemFonts, setSystemFonts] = useState<string[]>([]);

  useEffect(() => {
    void window.aozoraApi?.listSystemFonts?.().then((fonts) => {
      if (Array.isArray(fonts) && fonts.length > 0) {
        setSystemFonts(fonts);
      }
    });
  }, []);

  // Ctrl+F 作品内検索
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findCursor, setFindCursor] = useState(0);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const lineRefs = useRef<Record<number, HTMLElement | null>>({});
  const registerLineRef = React.useCallback((index: number, el: HTMLElement | null) => {
    lineRefs.current[index] = el;
  }, []);
  const verticalContainerRef = useRef<HTMLDivElement | null>(null);

  // 作品内検索の一致行インデックス一覧（本文・読み・翻訳を対象）
  const matchedLineIndices = React.useMemo(() => {
    if (!document || !findQuery.trim()) return [];
    const q = findQuery.trim().toLowerCase();
    const lang = displaySettings.translationLang;
    const hits: number[] = [];
    for (const line of document.lines) {
      const hay = [
        line.displayText,
        line.customReadingText ?? line.readingText,
        line.translations?.[lang] ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        hits.push(line.index);
      }
    }
    return hits;
  }, [document, findQuery, displaySettings.translationLang]);

  // Ctrl+F / Cmd+F で作品内検索を開く
  useEffect(() => {
    const onFindShortcut = (e: KeyboardEvent) => {
      // 作品一覧・書き出しなどの画面を開いている間は、後ろの検索バーを開かない
      if (window.document.querySelector('[data-modal="true"]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (!document) return;
        e.preventDefault();
        setFindOpen(true);
        window.setTimeout(() => {
          findInputRef.current?.focus();
          findInputRef.current?.select();
        }, 10);
      } else if (e.key === 'Escape' && findOpen && !e.isComposing) {
        setFindOpen(false);
      }
    };
    window.addEventListener('keydown', onFindShortcut);
    return () => window.removeEventListener('keydown', onFindShortcut);
  }, [document, findOpen]);

  // 作品が切り替わったら作品内検索クエリとレンダラー側形態素マップをクリア
  // （メインプロセス側の10,000文キャッシュは保持されるため再読み込みも高速）
  useEffect(() => {
    setFindQuery('');
    setFindCursor(0);
    morphemeMapRef.current = {};
    setMorphemeMap({});
    // 編集中の読み・翻訳ドラフトも破棄する。行IDは作品ごとに同じ採番
    // （line-連番）のため、残すと別作品の同番号行に前の作品のドラフトが
    // 表示され、そのまま保存できてしまう
    setEditingReadingId(null);
    setReadingDraft('');
    setEditingTranslationId(null);
    setTranslationDraft('');
  }, [document?.id]);

  // 形態素解析エンジン切替（Sudachi ↔ kuromoji）時はレンダラー側マップをリセットして即座に再解析
  useEffect(() => {
    if (morphemeRevision === 0) return;
    morphemeMapRef.current = {};
    setMorphemeMap({});
  }, [morphemeRevision]);

  const preparedDictionary = React.useMemo(() => prepareDictionary(dictionary), [dictionary]);
  const matchedLineSet = React.useMemo(() => new Set(matchedLineIndices), [matchedLineIndices]);
  const characterMap = React.useMemo(
    () => new Map(characters.map((c) => [c.name, c])),
    [characters],
  );
  // 作品の難しさの目安（漢字の割合・漢字のレベル・文の長さから計算）
  const difficulty = React.useMemo(
    () => (document ? computeTextDifficulty(document.lines) : null),
    [document?.lines],
  );
  // 語彙レベル: 形態素解析済みの行の語について、学習者辞書の JLPT レベル分布から
  // 「そのレベルまで分かれば語彙の約9割をカバーできる」レベルを推定する（語彙ベースの目安。
  // 解析が済んだ行だけが対象なので、読み進めるにつれて精度が上がる）
  // 計算自体は全冊レベル判定バッチと共有の computeVocabLevel に委ねる
  const vocabLevel = React.useMemo(() => {
    if (!document) return null;
    const tokenLists: MorphemeToken[][] = [];
    for (const line of document.lines) {
      const tokens = lookupTokens(morphemeMap, line.displayText);
      if (tokens) tokenLists.push(tokens);
    }
    return computeVocabLevel(tokenLists);
  }, [document?.lines, morphemeMap]);
  const activeFindLineIndex =
    findOpen && matchedLineIndices.length > 0 ? matchedLineIndices[findCursor] : null;

  // 検索語を変えたときだけ、カーソルを先頭に戻して最初のヒットへスクロールする。
  // （本文の編集や翻訳の進行で一致行が計算し直されるたびに、先頭へ飛び戻らないようにするため）
  useEffect(() => {
    setFindCursor(0);
    if (matchedLineIndices.length > 0) {
      lineRefs.current[matchedLineIndices[0]]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
    // 検索語（findQuery）が変わったときだけ動かす
  }, [findQuery]);

  // 一致行が減ったときは、カーソルが範囲外を指さないようにそろえる
  useEffect(() => {
    if (findCursor > 0 && findCursor >= matchedLineIndices.length) {
      setFindCursor(Math.max(0, matchedLineIndices.length - 1));
    }
  }, [findCursor, matchedLineIndices.length]);

  const jumpToFindMatch = (delta: number) => {
    if (matchedLineIndices.length === 0) return;
    const next = (findCursor + delta + matchedLineIndices.length) % matchedLineIndices.length;
    setFindCursor(next);
    lineRefs.current[matchedLineIndices[next]]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'center',
    });
  };

  // 題名のローマ字ルビ用形態素解析（日本語UI以外のときのみ実行）
  useEffect(() => {
    if (locale === 'ja') return;
    const title = document?.title?.trim();
    if (!title || lookupTokens(morphemeMapRef.current, document!.title)) {
      return;
    }
    let cancelled = false;
    void window.aozoraApi
      .analyzeMorphemesBatch([document!.title])
      .then((analyzed) => {
        if (!cancelled && analyzed) {
          setMorphemeMap((prev) => ({ ...prev, ...analyzed }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [document?.id, document?.title, locale, morphemeRevision]);

  // 形態素解析モードが選択されている場合、未解析の行をバックグラウンドで一括解析
  // （初回30行で先頭を即座に描画し、以降は60行ずつ解析＋毎チャンクUIへ描画・スクロール時間を譲る）
  useEffect(() => {
    const needMorphemes =
      (displaySettings.readingMode !== 'plain' &&
        (displaySettings.showReadingText || displaySettings.writingMode === 'vertical')) ||
      // マウスを乗せて読みを出すには、本文の単語分割が必要
      (Boolean(displaySettings.showHoverReading) &&
        (displaySettings.showDisplayText || displaySettings.writingMode === 'vertical'));
    if (!document || !needMorphemes) {
      setAnalyzingMorphemes(false);
      setMorphemeProgress(null);
      return;
    }

    const currentMap = morphemeMapRef.current;
    const seen = new Set<string>();
    const targets: string[] = [];
    for (const l of document.lines) {
      const txt = l.displayText;
      if (txt.trim().length > 0 && !lookupTokens(currentMap, txt) && !seen.has(txt)) {
        seen.add(txt);
        targets.push(txt);
      }
    }

    if (targets.length === 0) {
      setAnalyzingMorphemes(false);
      setMorphemeProgress(null);
      return;
    }

    let cancelled = false;
    setAnalyzingMorphemes(true);
    setMorphemeProgress({ done: 0, total: targets.length });

    const yieldToBrowser = () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => {
          window.setTimeout(resolve, 16);
        });
      });

    void (async () => {
      try {
        let offset = 0;
        let chunkSize = 30;
        while (offset < targets.length) {
          if (cancelled) break;
          const chunk = targets.slice(offset, offset + chunkSize);
          offset += chunk.length;
          chunkSize = 60;
          let analyzed: Record<string, MorphemeToken[]> | null = null;
          try {
            analyzed = await window.aozoraApi.analyzeMorphemesBatch(chunk);
          } catch (err) {
            // 1 かたまりが失敗しても、残りの行の解析は続ける
            console.warn('形態素解析に失敗した行があります（続行します）', err);
          }
          if (cancelled) break;
          if (analyzed) {
            const result = analyzed;
            setMorphemeMap((prev) => ({ ...prev, ...result }));
          }
          setMorphemeProgress({ done: Math.min(offset, targets.length), total: targets.length });
          if (offset < targets.length) {
            await yieldToBrowser();
          }
        }
      } finally {
        if (!cancelled) {
          setAnalyzingMorphemes(false);
          setMorphemeProgress(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    document,
    displaySettings.readingMode,
    displaySettings.showReadingText,
    displaySettings.writingMode,
    displaySettings.showHoverReading,
    displaySettings.showDisplayText,
    morphemeRevision,
  ]);

  // 形態素解析が完了した作品は、語彙レベル（全文・確定値）を保存して全冊レベル判定の
  // サンプル推定を上書きする。作品IDは sourceUrl とカタログURL（XHTML / テキストZIP）の
  // 完全一致でのみ特定し、特定できなければ保存しない（タイトル等からの推測はしない）。
  useEffect(() => {
    const wasAnalyzing = prevAnalyzingRef.current;
    prevAnalyzingRef.current = analyzingMorphemes;
    if (!wasAnalyzing || analyzingMorphemes) return;
    if (!document || document.sourceType !== 'aozora-url' || !document.sourceUrl) return;
    if (!vocabLevel) return;
    // 解析が途中で止まった場合（表示設定を切り替えた・一部の行の解析に失敗した など）は
    // 全文の確定値ではないので保存しない。本文のある行がすべて解析済みのときだけ保存する
    const map = morphemeMapRef.current;
    const fullyAnalyzed = document.lines.every(
      (l) => l.displayText.trim().length === 0 || Boolean(lookupTokens(map, l.displayText)),
    );
    if (!fullyAnalyzed) return;
    const saveKey = `${document.id}:${morphemeRevision}`;
    if (levelSavedKeyRef.current === saveKey) return;
    levelSavedKeyRef.current = saveKey;
    const info: WorkLevelInfo = {
      headline: vocabLevel.headline,
      shares: vocabLevel.shares,
      taggedShare: vocabLevel.taggedShare,
      tokenCount: vocabLevel.tokenCount,
      sampledLines: vocabLevel.countedLines,
      computedAt: new Date().toISOString(),
      source: 'full',
    };
    const sourceUrl = document.sourceUrl;
    void (async () => {
      try {
        const workId = await window.aozoraApi.findCatalogWorkIdByUrl(sourceUrl);
        if (workId) {
          await window.aozoraApi.saveWorkLevels({ [workId]: info });
        }
      } catch {
        // レベルの保存に失敗しても閲覧・読み上げには影響させない
      }
    })();
  }, [analyzingMorphemes, document, vocabLevel, morphemeRevision]);

  useEffect(() => {
    if (playingIndex !== null && lineRefs.current[playingIndex]) {
      lineRefs.current[playingIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
  }, [playingIndex]);

  const bodyCssFont = resolveBodyCssFontFamily(displaySettings);
  const translationCssFont = resolveTranslationCssFontFamily(displaySettings);
  const fontScale = Math.min(
    250,
    Math.max(
      80,
      Math.round((displaySettings.fontScale ?? LEGACY_FONT_SCALE[displaySettings.fontSize] ?? 100) / 10) *
        10,
    ),
  );
  const fontPx = React.useMemo<FontPxSizes>(
    () => ({
      chapter: Math.round((16 * fontScale) / 100),
      body: Math.round((14 * fontScale) / 100),
      sub: Math.round((12 * fontScale) / 100),
    }),
    [fontScale],
  );
  const rubyScale = displaySettings.rubyScale ?? 0.78;
  const furiganaLevel: FuriganaLevel = isFuriganaLevel(displaySettings.furiganaLevel)
    ? displaySettings.furiganaLevel
    : 'all';
  const activeTheme: ThemeId = displaySettings.theme ?? 'default';

  const adjustFontScale = (delta: number) => {
    const next = Math.min(250, Math.max(80, fontScale + delta));
    onDisplaySettingsChange({ ...displaySettings, fontScale: next });
  };

  const adjustRubyScale = (delta: number) => {
    const next = Math.round(Math.min(1.3, Math.max(0.45, rubyScale + delta)) * 100) / 100;
    onDisplaySettingsChange({ ...displaySettings, rubyScale: next });
  };

  const themeSwatches: Array<{ id: ThemeId; title: string; dotClass: string }> = [
    { id: 'default', title: 'Default (Navy)', dotClass: 'bg-[#312e81] ring-indigo-300' },
    { id: 'black', title: 'Black (Onyx)', dotClass: 'bg-[#000000] ring-zinc-300' },
    { id: 'pink', title: 'Pink (Rose)', dotClass: 'bg-[#ec4899] ring-pink-200' },
  ];

  const renderThemeSwitcher = () => (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1"
      title="Theme / テーマカラー"
    >
      {themeSwatches.map((sw) => {
        const selected = activeTheme === sw.id;
        return (
          <button
            key={sw.id}
            type="button"
            onClick={() => onDisplaySettingsChange({ ...displaySettings, theme: sw.id })}
            title={sw.title}
            className={`h-4 w-4 rounded-full border border-slate-500/70 transition ${sw.dotClass} ${
              selected ? 'scale-110 ring-2 ring-offset-1 ring-offset-slate-900' : 'opacity-70 hover:opacity-100'
            }`}
          />
        );
      })}
    </div>
  );

  if (!document) {
    return (
      <main className="relative flex flex-1 flex-col items-center justify-center p-10 text-center">
        <button
          type="button"
          onClick={() =>
            onDisplaySettingsChange({
              ...displaySettings,
              sidebarCollapsed: !displaySettings.sidebarCollapsed,
            })
          }
          className="absolute top-4 left-4 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          title="Toggle Sidebar / サイドバー表示切替"
        >
          {displaySettings.sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
        <div className="absolute top-4 right-6 flex items-center gap-2">
          {renderThemeSwitcher()}
          <div
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px]"
            title="UI Language / 表示言語"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-400" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as UiLocale)}
              className="bg-slate-900 text-[11px] font-semibold text-slate-200 focus:outline-none"
            >
              {UI_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.nativeLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="max-w-md space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <ListMusic className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-100">{t('editor.emptyTitle')}</h2>
          <p className="text-sm leading-relaxed text-slate-400">{t('editor.emptyDesc')}</p>
        </div>
      </main>
    );
  }

  const startReadingEdit = (line: ScriptLine) => {
    setEditingTranslationId(null);
    setEditingReadingId(line.id);
    setReadingDraft(line.customReadingText ?? line.readingText);
  };

  const commitReadingEdit = (line: ScriptLine) => {
    const trimmed = readingDraft.trim();
    if (!trimmed || trimmed === line.readingText) {
      onUpdateLineReading(line.id, undefined);
    } else {
      onUpdateLineReading(line.id, trimmed);
    }
    setEditingReadingId(null);
  };

  const startTranslationEdit = (line: ScriptLine) => {
    setEditingReadingId(null);
    setEditingTranslationId(line.id);
    setTranslationDraft(line.translations?.[displaySettings.translationLang] ?? '');
  };

  const commitTranslationEdit = (line: ScriptLine) => {
    onUpdateLineTranslation(line.id, displaySettings.translationLang, translationDraft.trim());
    setEditingTranslationId(null);
  };

  const scrollToLine = (idx: number) => {
    lineRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleLayer = (key: 'showDisplayText' | 'showReadingText' | 'showTranslation') => {
    const next = { ...displaySettings, [key]: !displaySettings[key] };
    // 全部OFFにならないように最低1つは残す
    if (!next.showDisplayText && !next.showReadingText && !next.showTranslation) {
      return;
    }
    onDisplaySettingsChange(next);
  };

  const formatSleepRemaining = (sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // スリープタイマーの選択UI（通常バーとミニプレイヤーで共用）
  const renderSleepTimerControl = () => (
    <div
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1"
      title={t('editor.sleepTimer')}
    >
      <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
      <select
        value={sleepTimerMode === 'off' ? 'off' : sleepTimerMode === 'chapter' ? 'chapter' : String(sleepTimerMode)}
        onChange={(e) => {
          const v = e.target.value;
          onSleepTimerChange(v === 'off' ? 'off' : v === 'chapter' ? 'chapter' : Number(v));
        }}
        className="bg-slate-900 text-[11px] font-semibold text-slate-200 focus:outline-none"
      >
        <option value="off">{t('editor.sleepOff')}</option>
        {[10, 20, 30, 45, 60].map((m) => (
          <option key={m} value={String(m)}>
            {t('editor.sleepMinutes', { count: m })}
          </option>
        ))}
        <option value="chapter">{t('editor.sleepChapterEnd')}</option>
      </select>
      {sleepRemainingSec !== null && (
        <span className="font-mono text-[11px] tabular-nums text-indigo-300">
          {t('editor.sleepRemaining', { time: formatSleepRemaining(sleepRemainingSec) })}
        </span>
      )}
    </div>
  );

  // ミニプレイヤー: 再生操作だけのコンパクト表示
  if (compactMode) {
    const cur = playingIndex ?? bookmarkIndex ?? 0;
    const goPrev = () => {
      const idx = Math.max(0, cur - 1);
      if (isContinuousPlaying) {
        onStartContinuous(idx);
      } else {
        onPlaySingleLine(idx);
      }
    };
    const goNext = () => {
      const idx = Math.min(document.lines.length - 1, cur + 1);
      if (isContinuousPlaying) {
        onStartContinuous(idx);
      } else {
        onPlaySingleLine(idx);
      }
    };
    return (
      <main className="flex flex-1 items-center justify-center overflow-hidden bg-slate-950 px-6">
        <div className="flex w-full max-w-xl flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-6 py-5">
          <div className="w-full min-w-0 text-center">
            <div className="truncate text-sm font-bold text-slate-100">{document.title}</div>
            <div className="mt-0.5 truncate text-xs text-slate-400">
              {document.author}
              {' / '}
              {t('editor.playingProgress', {
                current: (playingIndex ?? bookmarkIndex ?? 0) + 1,
                total: document.lines.length,
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            {!isContinuousPlaying && playingIndex === null ? (
              <button
                type="button"
                onClick={() => onStartContinuous(playingIndex ?? bookmarkIndex ?? 0)}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
              >
                <Play className="h-4 w-4 fill-current" />
                {bookmarkIndex !== null && bookmarkIndex > 0
                  ? t('editor.playContinue')
                  : t('editor.playFromStart')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/40 transition hover:bg-amber-500/30"
                >
                  {isPaused ? (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      {t('editor.resume')}
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      {t('editor.pause')}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onStop}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30 transition hover:bg-rose-500/25"
                >
                  <Square className="h-4 w-4 fill-current" />
                  {t('editor.stop')}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {renderSleepTimerControl()}
            <button
              type="button"
              onClick={onToggleCompactMode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
              title={t('editor.miniPlayer')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              {t('editor.miniPlayer')}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-slate-950">
      {/* 作品ヘッダ＆プレイヤーバー */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/60 px-6 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() =>
              onDisplaySettingsChange({
                ...displaySettings,
                sidebarCollapsed: !displaySettings.sidebarCollapsed,
              })
            }
            className={`shrink-0 rounded-lg border p-2 transition ${
              displaySettings.sidebarCollapsed
                ? 'border-indigo-500/50 bg-indigo-600/20 text-indigo-200 hover:bg-indigo-600/30'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-100'
            }`}
            title="Toggle Sidebar / 左パネル表示切替"
          >
            {displaySettings.sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                className={`${
                  locale !== 'ja' ? 'aozora-title-ruby ' : ''
                }truncate text-lg font-bold text-slate-100`}
              >
                {locale !== 'ja' && lookupTokens(morphemeMap, document.title)
                  ? (
                      applyDictionaryToMorphemes(lookupTokens(morphemeMap, document.title), dictionary) ??
                      lookupTokens(morphemeMap, document.title) ??
                      []
                    ).map((tok, idx) =>
                      tok.isSymbol || !tok.romaji ? (
                        <React.Fragment key={`${idx}-${tok.surface}`}>{tok.surface}</React.Fragment>
                      ) : (
                        <ruby key={`${idx}-${tok.surface}`}>
                          {tok.surface}
                          <rt>{tok.romaji}</rt>
                        </ruby>
                      ),
                    )
                  : document.title}
              </h2>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                {document.author}
              </span>
            </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-400">
            {difficulty && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  difficulty.level === 1
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : difficulty.level === 2
                      ? 'bg-sky-500/15 text-sky-300'
                      : difficulty.level === 3
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-rose-500/15 text-rose-300'
                }`}
                title={tl(
                  `難しさの目安 ${difficulty.score}/100
漢字の割合: ${Math.round(difficulty.kanjiRatio * 100)}%
小学校で習わない漢字: ${Math.round(difficulty.nonKyoikuRatio * 100)}%
常用漢字以外: ${Math.round(difficulty.hyogaiRatio * 100)}%
1文の平均: ${Math.round(difficulty.avgSentenceLength)}字
漢字の種類: ${difficulty.uniqueKanji}字`,
                  `Difficulty ${difficulty.score}/100
Kanji: ${Math.round(difficulty.kanjiRatio * 100)}% of text
Beyond elementary school: ${Math.round(difficulty.nonKyoikuRatio * 100)}%
Non-Jōyō: ${Math.round(difficulty.hyogaiRatio * 100)}%
Avg. sentence: ${Math.round(difficulty.avgSentenceLength)} chars
Distinct kanji: ${difficulty.uniqueKanji}`,
                )}
              >
                {
                  [
                    tl('やさしい', 'Easy'),
                    tl('ふつう', 'Medium'),
                    tl('むずかしい', 'Hard'),
                    tl('とてもむずかしい', 'Very hard'),
                  ][difficulty.level - 1]
                }
              </span>
            )}
            {vocabLevel && (
              <span className="flex items-center gap-1.5" title={t('editor.vocabLevelTitle')}>
                <span className="font-medium text-slate-300">
                  {t('editor.vocabLevel', { level: `N${vocabLevel.headline}` })}
                </span>
                <span className="flex h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                  {[5, 4, 3, 2, 1].map((lv) => (
                    <span
                      key={lv}
                      style={{ width: `${vocabLevel.shares[lv - 1] * 100}%` }}
                      className={
                        lv === 5
                          ? 'bg-emerald-400'
                          : lv === 4
                            ? 'bg-sky-400'
                            : lv === 3
                              ? 'bg-amber-400'
                              : lv === 2
                                ? 'bg-orange-400'
                                : 'bg-rose-400'
                      }
                    />
                  ))}
                </span>
                <span className="text-[10px] text-slate-500">
                  {t('editor.vocabTaggedShare', {
                    percent: Math.round(vocabLevel.taggedShare * 100),
                  })}
                </span>
              </span>
            )}
            <span>{t('editor.totalLines', { count: document.lines.length })}</span>
            {document.chapters.length > 0 && (
              <span>{t('editor.chaptersCount', { count: document.chapters.length })}</span>
            )}
            {playingIndex !== null ? (
              <span className="font-medium text-indigo-400">
                {t('editor.playingProgress', {
                  current: playingIndex + 1,
                  total: document.lines.length,
                })}{' '}
                ({Math.min(100, Math.round(((playingIndex + 1) / document.lines.length) * 100))}%)
              </span>
            ) : (
              bookmarkIndex !== null &&
              bookmarkIndex > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToLine(bookmarkIndex)}
                  className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-medium text-indigo-300 transition hover:bg-indigo-500/25"
                  title={t('editor.bookmarkResume')}
                >
                  <Bookmark className="h-3 w-3" />
                  {bookmarkIndex + 1} / {document.lines.length} (
                  {Math.min(100, Math.round(((bookmarkIndex + 1) / document.lines.length) * 100))}%)
                </button>
              )
            )}
          </div>
          </div>
        </div>

        {/* 再生・書き出しコントロール＆JA/EN切替 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-700 bg-slate-900 text-[11px]">
            <button
              type="button"
              onClick={() => onSpeechSourceChange('original')}
              className={`px-2.5 py-1.5 font-medium transition ${
                speechSource === 'original'
                  ? 'bg-indigo-600/40 text-indigo-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('editor.playOriginal')}
            </button>
            <button
              type="button"
              onClick={() => onSpeechSourceChange('translation')}
              className={`px-2.5 py-1.5 font-medium transition ${
                speechSource === 'translation'
                  ? 'bg-sky-600/40 text-sky-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('editor.playTranslation', { lang: displaySettings.translationLang.toUpperCase() })}
            </button>
          </div>

          {!isContinuousPlaying && playingIndex === null ? (
            <button
              type="button"
              onClick={() => onStartContinuous(playingIndex ?? bookmarkIndex ?? 0)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
              title="Space"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {bookmarkIndex !== null && bookmarkIndex > 0
                ? t('editor.playContinue')
                : t('editor.playFromStart')}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/40 transition hover:bg-amber-500/30"
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {t('editor.resume')}
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    {t('editor.pause')}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30 transition hover:bg-rose-500/25"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {t('editor.stop')}
              </button>
            </>
          )}

          {/* リピーティング練習（読み上げのあとに、まねして声に出す間をあける） */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 ${
              practiceMode !== 'off'
                ? 'border-emerald-500/50 bg-emerald-500/15'
                : 'border-slate-700 bg-slate-900'
            }`}
            title={tl(
              '連続再生で1行読むごとに、同じ長さの「声に出してまねする間」をあけます',
              'After each line, pause for as long as the line so you can repeat it aloud',
            )}
          >
            <Mic
              className={`h-3.5 w-3.5 shrink-0 ${practiceMode !== 'off' ? 'text-emerald-300' : 'text-slate-400'}`}
            />
            <select
              value={practiceMode}
              onChange={(e) => onPracticeModeChange(e.target.value as PracticeMode)}
              className="bg-transparent text-[11px] font-semibold text-slate-200 focus:outline-none"
            >
              <option value="off" className="bg-slate-900">
                {tl('練習：オフ', 'Practice: off')}
              </option>
              <option value="gap1" className="bg-slate-900">
                {tl('リピーティング（1回ずつ）', 'Repeat after (×1)')}
              </option>
              <option value="gap2" className="bg-slate-900">
                {tl('リピーティング（2回ずつ）', 'Repeat after (×2)')}
              </option>
              <option value="gap3" className="bg-slate-900">
                {tl('リピーティング（3回ずつ）', 'Repeat after (×3)')}
              </option>
            </select>
          </div>

          {/* 1行リピート（シャドーイング）＆ 作品内検索 (Ctrl+F) */}
          <button
            type="button"
            onClick={onToggleRepeatSingleLine}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              repeatSingleLine
                ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/60'
                : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
            title={t('editor.repeatLine')}
          >
            <Repeat1 className="h-3.5 w-3.5" />
          </button>

          {renderSleepTimerControl()}

          <button
            type="button"
            onClick={onToggleCompactMode}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-400 transition hover:text-slate-200"
            title={t('editor.miniPlayer')}
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setFindOpen((prev) => {
                const next = !prev;
                if (next) {
                  window.setTimeout(() => findInputRef.current?.focus(), 10);
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              findOpen
                ? 'bg-indigo-600/30 text-indigo-200 ring-1 ring-indigo-500/50'
                : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
            title="Ctrl+F"
          >
            <Search className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              onDisplaySettingsChange({
                ...displaySettings,
                displayToolbarCollapsed: !displaySettings.displayToolbarCollapsed,
              })
            }
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              !displaySettings.displayToolbarCollapsed
                ? 'bg-indigo-600/25 text-indigo-200 ring-1 ring-indigo-500/40'
                : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle Display Bar / 表示設定バー切替"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={savingLibrary}
            onClick={onSaveToLibrary}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              hasUnsavedChanges
                ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/50 hover:bg-amber-500/30'
                : 'border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
            title="Ctrl+S"
          >
            <Save className="h-3.5 w-3.5" />
            {savingLibrary
              ? t('ai.saving')
              : hasUnsavedChanges
                ? t('editor.saveLibrary')
                : t('editor.savedLibrary')}
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500"
          >
            <Download className="h-3.5 w-3.5" />
            {t('editor.export')}
          </button>

          {/* ヘッダー右上：テーマ切替・UI言語切替 (10言語) ＆ ヘルプ */}
          <div className="ml-1 inline-flex items-center gap-1.5">
            {renderThemeSwitcher()}
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px]"
              title="UI Language / 表示言語"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-400" />
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as UiLocale)}
                className="bg-slate-900 text-[11px] font-semibold text-slate-200 focus:outline-none"
              >
                {UI_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenVocab}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-200"
            title={tl('単語帳（Anki 用に書き出せます）', 'Vocabulary list (export for Anki)')}
          >
            <BookMarked className="h-3.5 w-3.5 text-emerald-400" />
            {tl('単語帳', 'Vocab')}
            {vocabCount > 0 && (
              <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-semibold text-emerald-300">
                {vocabCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-200"
            title={t('help.title')}
          >
            <HelpCircle className="h-3.5 w-3.5 text-indigo-400" />
            {t('help.button')}
          </button>
        </div>
      </header>

      {/* 表示設定バー（フォント・文字サイズ・3段カード表示切替） */}
      {!displaySettings.displayToolbarCollapsed && (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/35 px-6 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* 本文フォント選択（プリセット ＋ PCフォント） */}
          <div className="flex items-center gap-1.5" title="Body Font / 本文フォント">
            <Type className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={
                displaySettings.customBodyFont
                  ? `sys:${displaySettings.customBodyFont}`
                  : `preset:${displaySettings.fontPreset}`
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val.startsWith('sys:')) {
                  onDisplaySettingsChange({
                    ...displaySettings,
                    customBodyFont: val.slice(4),
                  });
                } else {
                  onDisplaySettingsChange({
                    ...displaySettings,
                    fontPreset: val.slice(7) as FontPresetId,
                    customBodyFont: undefined,
                  });
                }
              }}
              className="max-w-44 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <optgroup label="Presets">
                {FONT_PRESETS.map((f) => (
                  <option key={f.id} value={`preset:${f.id}`}>
                    {t(`editor.font.${f.id}`)}
                  </option>
                ))}
              </optgroup>
              {systemFonts.length > 0 && (
                <optgroup label={`PC Fonts (${systemFonts.length})`}>
                  {systemFonts.map((fontName) => (
                    <option key={fontName} value={`sys:${fontName}`}>
                      {fontName}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* 翻訳フォント選択（本文と同じ or PCフォント） */}
          <div className="flex items-center gap-1" title="Translation Font / 翻訳フォント">
            <Languages className="h-3.5 w-3.5 text-sky-400" />
            <select
              value={displaySettings.translationFont ?? ''}
              onChange={(e) =>
                onDisplaySettingsChange({
                  ...displaySettings,
                  translationFont: e.target.value || undefined,
                })
              }
              className="max-w-40 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-sky-200 focus:border-sky-500 focus:outline-none"
            >
              <option value="">
                {locale === 'ja' ? '翻訳フォント: 本文と同じ' : 'Trans font: Same as body'}
              </option>
              {systemFonts.map((fontName) => (
                <option key={fontName} value={fontName}>
                  {fontName}
                </option>
              ))}
            </select>
          </div>

          {/* 本文文字サイズ（80%〜250%、10%刻み） */}
          <div
            className="inline-flex items-center overflow-hidden rounded-md border border-slate-700 bg-slate-900"
            title={
              locale === 'ja'
                ? '本文の文字サイズ（80%〜250%・10%刻み / 中央クリックで100%）'
                : 'Text Size (80%–250% in 10% steps / click % to reset)'
            }
          >
            <span className="border-r border-slate-700/80 px-2 py-1 text-[10px] font-semibold text-slate-400">
              {locale === 'ja' ? '文字' : 'Text'}
            </span>
            <button
              type="button"
              onClick={() => adjustFontScale(-10)}
              disabled={fontScale <= 80}
              className="px-2 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-35"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => onDisplaySettingsChange({ ...displaySettings, fontScale: 100 })}
              className="min-w-11 px-1.5 py-1 text-center font-mono text-[10px] text-slate-200 transition hover:bg-slate-800"
            >
              {fontScale}%
            </button>
            <button
              type="button"
              onClick={() => adjustFontScale(10)}
              disabled={fontScale >= 250}
              className="px-2 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-35"
            >
              ＋
            </button>
          </div>

          {/* 横書き / 縦書き（文庫本モード）切替 */}
          <div className="inline-flex overflow-hidden rounded-md border border-slate-700 bg-slate-900">
            <button
              type="button"
              onClick={() =>
                onDisplaySettingsChange({ ...displaySettings, writingMode: 'horizontal' })
              }
              className={`px-2 py-1 text-[11px] font-medium transition ${
                displaySettings.writingMode !== 'vertical'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {t('editor.writingHorizontal')}
            </button>
            <button
              type="button"
              onClick={() =>
                onDisplaySettingsChange({ ...displaySettings, writingMode: 'vertical' })
              }
              className={`px-2 py-1 text-[11px] font-medium transition ${
                displaySettings.writingMode === 'vertical'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {t('editor.writingVertical')}
            </button>
          </div>

          {/* 読み表示モード（通常 / 形態素ローマ字ルビ / 形態素ふりがなルビ / ローマ字文） */}
          <div className="flex items-center gap-1.5">
            <select
              value={displaySettings.readingMode}
              onChange={(e) =>
                onDisplaySettingsChange({
                  ...displaySettings,
                  readingMode: e.target.value as ReadingDisplayMode,
                  showReadingText: true,
                })
              }
              className="rounded-md border border-indigo-500/40 bg-slate-900 px-2 py-1 text-[11px] text-indigo-200 focus:border-indigo-400 focus:outline-none"
            >
              {READING_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {t(`editor.readingMode.${m.id}`)}
                </option>
              ))}
            </select>
            {(displaySettings.readingMode === 'romaji-ruby' ||
              displaySettings.readingMode === 'furigana') && (
              <div
                className="inline-flex items-center overflow-hidden rounded-md border border-slate-700 bg-slate-900 text-[11px]"
                title={locale === 'ja' ? '読みルビのサイズ調整' : 'Adjust ruby size'}
              >
                <span className="px-1.5 text-[10px] text-slate-400">
                  {locale === 'ja' ? 'ルビ' : 'Ruby'}
                </span>
                <button
                  type="button"
                  onClick={() => adjustRubyScale(-0.05)}
                  className="px-1.5 py-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                  title="-5%"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => onDisplaySettingsChange({ ...displaySettings, rubyScale: 0.78 })}
                  className="min-w-10 px-1 py-1 text-center font-mono text-[10px] text-indigo-200 hover:bg-slate-800"
                  title={locale === 'ja' ? 'クリックで標準(78%)に戻す' : 'Reset to 78%'}
                >
                  {Math.round(rubyScale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => adjustRubyScale(0.05)}
                  className="px-1.5 py-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                  title="+5%"
                >
                  +
                </button>
              </div>
            )}
            {displaySettings.readingMode === 'furigana' && (
              <select
                value={furiganaLevel}
                onChange={(e) =>
                  onDisplaySettingsChange({
                    ...displaySettings,
                    furiganaLevel: e.target.value as FuriganaLevel,
                  })
                }
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-400 focus:outline-none"
                title={tl(
                  'ふりがなをつける漢字の範囲（難しい漢字だけにすると、漢字を読む練習になります）',
                  'Which kanji get furigana (only difficult ones helps you practice reading)',
                )}
              >
                <option value="all">{tl('ふりがな：すべての漢字', 'Furigana: all kanji')}</option>
                <option value="non-kyoiku">
                  {tl('ふりがな：小学校で習わない漢字だけ', 'Furigana: beyond elementary school')}
                </option>
                <option value="non-joyo">
                  {tl('ふりがな：常用漢字以外だけ', 'Furigana: non-Jōyō kanji only')}
                </option>
              </select>
            )}
            {analyzingMorphemes && (
              <span title={t('editor.analyzing')} className="inline-flex">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
              </span>
            )}
          </div>
        </div>

        {/* カード3段表示トグル */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Eye className="h-3.5 w-3.5" />
            {t('editor.cardDisplay')}
          </span>
          <TogglePill
            label={t('editor.layerBody')}
            active={displaySettings.showDisplayText}
            onClick={() => toggleLayer('showDisplayText')}
          />
          <TogglePill
            label={t('editor.layerReading')}
            active={displaySettings.showReadingText}
            onClick={() => toggleLayer('showReadingText')}
          />
          <TogglePill
            label={t('editor.layerTranslation')}
            active={displaySettings.showTranslation}
            onClick={() => toggleLayer('showTranslation')}
          />
          <TogglePill
            label={tl('マウスで読み', 'Hover reading')}
            active={Boolean(displaySettings.showHoverReading)}
            onClick={() =>
              onDisplaySettingsChange({
                ...displaySettings,
                showHoverReading: !displaySettings.showHoverReading,
              })
            }
          />
          <TogglePill
            label={t('editor.hoverGloss')}
            active={displaySettings.showHoverGloss !== false}
            onClick={() =>
              onDisplaySettingsChange({
                ...displaySettings,
                showHoverGloss: displaySettings.showHoverGloss === false,
              })
            }
          />

          {displaySettings.showTranslation && (
            <div className="ml-1 flex items-center gap-1">
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              <select
                value={displaySettings.translationLang}
                onChange={(e) =>
                  onDisplaySettingsChange({
                    ...displaySettings,
                    translationLang: e.target.value,
                  })
                }
                className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-sky-200 focus:border-sky-500 focus:outline-none"
              >
                {TRANSLATION_LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
      )}

      {/* 読書進捗バー */}
      {document.lines.length > 0 && (playingIndex !== null || bookmarkIndex !== null) && (
        <div className="h-0.5 w-full bg-slate-800">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{
              width: `${Math.min(
                100,
                Math.round((((playingIndex ?? bookmarkIndex ?? 0) + 1) / document.lines.length) * 100),
              )}%`,
            }}
          />
        </div>
      )}

      {/* Ctrl+F 作品内検索バー */}
      {findOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-indigo-500/30 bg-slate-900/90 px-6 py-2 text-xs">
          <Search className="h-3.5 w-3.5 text-indigo-400" />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              // 日本語入力の変換を確定するための Enter では、次の一致へ移動しない
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                jumpToFindMatch(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder={t('editor.findPlaceholder')}
            className="w-64 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <span className="font-mono text-[11px] text-slate-400">
            {findQuery.trim()
              ? matchedLineIndices.length > 0
                ? `${findCursor + 1} / ${matchedLineIndices.length}`
                : '0 / 0'
              : ''}
          </span>
          <button
            type="button"
            disabled={matchedLineIndices.length === 0}
            onClick={() => jumpToFindMatch(-1)}
            className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Shift+Enter"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={matchedLineIndices.length === 0}
            onClick={() => jumpToFindMatch(1)}
            className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Enter"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFindOpen(false);
              setFindQuery('');
            }}
            className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            title="Esc"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 作品読み込み中 / ルビ解析中のプログレスバー */}
      {(loadingDoc || (analyzingMorphemes && morphemeProgress)) && (
        <div className="border-b border-indigo-500/30 bg-indigo-950/50 px-6 py-2">
          {loadingDoc ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-indigo-200">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                  {t('source.loading')}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="aozora-indeterminate-bar h-full rounded-full bg-indigo-400" />
              </div>
            </div>
          ) : (
            morphemeProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-indigo-200">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                    {t('editor.analyzing')} ({morphemeProgress.done} / {morphemeProgress.total})
                  </span>
                  <span className="font-mono text-indigo-300">
                    {Math.round(
                      (morphemeProgress.done / Math.max(1, morphemeProgress.total)) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-400 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (morphemeProgress.done / Math.max(1, morphemeProgress.total)) * 100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* チャプタージャンプバー */}
      {document.chapters.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800/80 bg-slate-900/20 px-6 py-1.5">
          <span className="shrink-0 text-[11px] font-semibold text-slate-500">
            {t('editor.chapterJump')}
          </span>
          {document.chapters.map((ch) => (
            <button
              key={ch.index}
              type="button"
              onClick={() => scrollToLine(ch.startLineIndex)}
              className="shrink-0 rounded-md bg-slate-800/80 px-2.5 py-0.5 text-xs text-slate-300 transition hover:bg-indigo-600/30 hover:text-indigo-200"
            >
              {ch.title}
            </button>
          ))}
        </div>
      )}

      {/* 台本ビュー：縦書き（文庫本モード） or 横書き（3段カードモード） */}
      {displaySettings.writingMode === 'vertical' ? (
        <div className="flex flex-1 flex-col overflow-hidden bg-slate-950">
          <div className="border-b border-slate-800/60 bg-slate-900/30 px-6 py-1 text-[11px] text-slate-400">
            {t('editor.verticalHint')}
          </div>
          <div
            ref={verticalContainerRef}
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && verticalContainerRef.current) {
                verticalContainerRef.current.scrollLeft -= e.deltaY;
              }
            }}
            className="aozora-vertical-reader flex-1 overflow-x-auto overflow-y-hidden px-12 py-10 text-slate-100"
            style={{ fontFamily: bodyCssFont }}
          >
            {/* 扉（タイトル・著者） */}
            <div className="ml-10 border-l border-slate-800/80 pl-8">
              <h1 className="text-2xl font-bold tracking-widest text-indigo-200">
                {document.title}
              </h1>
              <p className="mt-6 text-base text-slate-400">{document.author}</p>
            </div>

            {/* 本文（縦書き） */}
            <div className="space-x-reverse" style={{ fontSize: `${fontPx.body}px` }}>
              {document.lines.map((line) => {
                const isPlaying = playingIndex === line.index;
                const isFindActive = activeFindLineIndex === line.index;
                const isFindMatched = findOpen && matchedLineSet.has(line.index);
                const tokens = applyRubyHintsAndDictionary(
                  lookupTokens(morphemeMap, line.displayText),
                  line.rubyHints,
                  dictionary,
                );
                const useFurigana =
                  displaySettings.readingMode === 'furigana' && Boolean(tokens);

                return (
                  <p
                    key={line.id}
                    data-line-index={line.index}
                    ref={(el) => {
                      lineRefs.current[line.index] = el;
                    }}
                    onClick={() => onStartContinuous(line.index)}
                    className={`cursor-pointer rounded-md px-1.5 py-1 transition ${
                      line.type === 'chapter'
                        ? 'mx-6 font-bold text-indigo-300'
                        : line.isParagraphEnd
                          ? 'ml-3'
                          : 'ml-0.5'
                    } ${
                      isPlaying
                        ? 'bg-indigo-600/30 text-white ring-1 ring-indigo-400/60'
                        : isFindActive
                          ? 'bg-amber-500/30 text-white ring-1 ring-amber-400/70'
                          : isFindMatched
                            ? 'bg-amber-500/15 text-amber-100'
                            : line.type === 'dialogue'
                              ? 'text-amber-100/95 hover:bg-slate-800/60'
                              : 'text-slate-100/95 hover:bg-slate-800/60'
                    }`}
                  >
                    {tokens && (useFurigana || displaySettings.showHoverReading) ? (
                      <RubyTokens
                        tokens={tokens}
                        furigana={useFurigana}
                        furiganaLevel={furiganaLevel}
                        hover={Boolean(displaySettings.showHoverReading)}
                        hoverGloss={displaySettings.showHoverGloss !== false}
                      />
                    ) : (
                      line.displayText
                    )}
                  </p>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-6 py-4">
        <div
          className="mx-auto max-w-4xl space-y-2.5"
          style={
            {
              fontFamily: bodyCssFont,
              '--aozora-ruby-scale': String(rubyScale),
            } as React.CSSProperties
          }
        >
          {document.lines.map((line) => {
            const isEditingReading = editingReadingId === line.id;
            const isEditingTranslation = editingTranslationId === line.id;
            return (
              <ScriptLineCard
                key={line.id}
                line={line}
                dictionary={dictionary}
                preparedDictionary={preparedDictionary}
                tokens={lookupTokens(morphemeMap, line.displayText)}
                characters={characters}
                characterEntry={characterMap.get(line.character)}
                displaySettings={displaySettings}
                fontPx={fontPx}
                translationCssFont={translationCssFont}
                isPlaying={playingIndex === line.index}
                isSynthesizing={synthesizingIndex === line.index}
                isFindActive={activeFindLineIndex === line.index}
                isFindMatched={findOpen && matchedLineSet.has(line.index)}
                isEditingReading={isEditingReading}
                readingDraft={isEditingReading ? readingDraft : ''}
                isEditingTranslation={isEditingTranslation}
                translationDraft={isEditingTranslation ? translationDraft : ''}
                registerLineRef={registerLineRef}
                onPlaySingleLine={onPlaySingleLine}
                onStartContinuous={onStartContinuous}
                onUpdateLineCharacter={onUpdateLineCharacter}
                onUpdateLineReading={onUpdateLineReading}
                onStartReadingEdit={startReadingEdit}
                onChangeReadingDraft={setReadingDraft}
                onCommitReadingEdit={commitReadingEdit}
                onCancelReadingEdit={() => setEditingReadingId(null)}
                onStartTranslationEdit={startTranslationEdit}
                onChangeTranslationDraft={setTranslationDraft}
                onCommitTranslationEdit={commitTranslationEdit}
                onCancelTranslationEdit={() => setEditingTranslationId(null)}
              />
            );
          })}
        </div>
      </div>
      )}
    </main>
  );
};

interface ScriptLineCardProps {
  line: ScriptLine;
  dictionary: DictionaryEntry[];
  preparedDictionary: DictionaryEntry[];
  tokens?: MorphemeToken[];
  characters: CastCharacter[];
  characterEntry?: CastCharacter;
  displaySettings: DisplaySettings;
  fontPx: FontPxSizes;
  translationCssFont: string;
  isPlaying: boolean;
  isSynthesizing: boolean;
  isFindActive: boolean;
  isFindMatched: boolean;
  isEditingReading: boolean;
  readingDraft: string;
  isEditingTranslation: boolean;
  translationDraft: string;
  registerLineRef: (index: number, el: HTMLElement | null) => void;
  onPlaySingleLine: (index: number) => void;
  onStartContinuous: (index: number) => void;
  onUpdateLineCharacter: (lineId: string, character: string) => void;
  onUpdateLineReading: (lineId: string, customReading: string | undefined) => void;
  onStartReadingEdit: (line: ScriptLine) => void;
  onChangeReadingDraft: (v: string) => void;
  onCommitReadingEdit: (line: ScriptLine) => void;
  onCancelReadingEdit: () => void;
  onStartTranslationEdit: (line: ScriptLine) => void;
  onChangeTranslationDraft: (v: string) => void;
  onCommitTranslationEdit: (line: ScriptLine) => void;
  onCancelTranslationEdit: () => void;
}

const ScriptLineCard = React.memo<ScriptLineCardProps>(
  ({
    line,
    dictionary,
    preparedDictionary,
    tokens,
    characters,
    characterEntry,
    displaySettings,
    fontPx,
    translationCssFont,
    isPlaying,
    isSynthesizing,
    isFindActive,
    isFindMatched,
    isEditingReading,
    readingDraft,
    isEditingTranslation,
    translationDraft,
    registerLineRef,
    onPlaySingleLine,
    onStartContinuous,
    onUpdateLineCharacter,
    onUpdateLineReading,
    onStartReadingEdit,
    onChangeReadingDraft,
    onCommitReadingEdit,
    onCancelReadingEdit,
    onStartTranslationEdit,
    onChangeTranslationDraft,
    onCommitTranslationEdit,
    onCancelTranslationEdit,
  }) => {
    const { locale, t } = useI18n();
    const baseReading = line.customReadingText ?? line.readingText;
    const effectiveReading = applyPreparedDictionaryKeepingRuby(
      baseReading,
      preparedDictionary,
      line.rubyHints,
      line.displayText,
    );
    const effectiveTokens = applyRubyHintsAndDictionary(tokens, line.rubyHints, dictionary);
    const hasReadingDiff = effectiveReading !== line.displayText;
    const translationText = line.translations?.[displaySettings.translationLang] ?? '';

    return (
      <div
        ref={(el) => registerLineRef(line.index, el)}
        data-line-index={line.index}
        className={`aozora-script-card group rounded-xl border p-3.5 transition ${
          isPlaying
            ? 'border-indigo-500 bg-indigo-950/40 shadow-md shadow-indigo-950/40'
            : isFindActive
              ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400/60'
              : isFindMatched
                ? 'border-amber-500/40 bg-amber-950/15'
                : line.type === 'chapter'
                  ? 'border-slate-700/80 bg-slate-900/80'
                  : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
        }`}
      >
        <div className="flex items-start gap-3">
          {/* 再生ボタン列 */}
          <div className="flex flex-col items-center gap-1 pt-0.5 font-sans">
            <button
              type="button"
              onClick={() => onPlaySingleLine(line.index)}
              disabled={isSynthesizing}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                isPlaying
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-indigo-600 hover:text-white'
              }`}
              title="この1行だけ試し聞き"
            >
              {isSynthesizing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isPlaying ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <span className="font-mono text-[10px] text-slate-500">{line.index + 1}</span>
          </div>

          {/* 本文・読み・翻訳（3段カード） */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-sans">
              {line.type === 'dialogue' && characters.length > 0 ? (
                <select
                  value={line.character}
                  onChange={(e) => onUpdateLineCharacter(line.id, e.target.value)}
                  className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 focus:outline-none"
                  title={locale === 'ja' ? 'このセリフの話者を変更' : 'Change speaker'}
                >
                  <option value="セリフ" className="bg-slate-900 text-slate-200">
                    {locale === 'ja' ? 'セリフ（未割当）' : 'Dialogue (Unassigned)'}
                  </option>
                  {!characterEntry && line.character !== 'セリフ' && (
                    <option value={line.character} className="bg-slate-900 text-amber-200">
                      {getLocalizedCharacterName(undefined, line.character, locale)}
                    </option>
                  )}
                  {characters.map((ch) => (
                    <option
                      key={ch.name}
                      value={ch.name}
                      className="bg-slate-900 text-amber-200"
                    >
                      {getLocalizedCharacterName(ch, ch.name, locale)}
                    </option>
                  ))}
                </select>
              ) : (
                <LineTypeBadge
                  type={line.type}
                  character={
                    line.character === 'セリフ' && locale !== 'ja'
                      ? 'Dialogue'
                      : getLocalizedCharacterName(characterEntry, line.character, locale)
                  }
                />
              )}
              {line.customReadingText && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                  {t('editor.readingEdited')}
                </span>
              )}
              <button
                type="button"
                onClick={() => onStartContinuous(line.index)}
                className="ml-auto text-[11px] text-slate-500 opacity-0 transition hover:text-indigo-300 group-hover:opacity-100"
              >
                {t('editor.playFromHere')}
              </button>
            </div>

            {/* 1段目：本文（字幕・表示用） */}
            {displaySettings.showDisplayText && (
              <p
                style={{
                  fontSize: `${line.type === 'chapter' ? fontPx.chapter : fontPx.body}px`,
                }}
                className={`leading-relaxed ${
                  line.type === 'chapter'
                    ? 'font-bold text-indigo-200'
                    : line.type === 'dialogue'
                      ? 'text-amber-100'
                      : 'text-slate-100'
                }`}
              >
                {displaySettings.showHoverReading && effectiveTokens ? (
                  <RubyTokens
                    tokens={effectiveTokens}
                    furigana={false}
                    hover
                    hoverGloss={displaySettings.showHoverGloss !== false}
                  />
                ) : (
                  line.displayText
                )}
              </p>
            )}

            {/* 2段目：読み（音声合成用・編集可能） */}
            {displaySettings.showReadingText &&
              (isEditingReading ? (
                <div className="space-y-1.5 pt-1 font-sans">
                  <textarea
                    value={readingDraft}
                    onChange={(e) => onChangeReadingDraft(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-indigo-500/60 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCommitReadingEdit(line)}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                    >
                      {t('editor.save')}
                    </button>
                    <button
                      type="button"
                      onClick={onCancelReadingEdit}
                      className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                    >
                      {t('editor.cancel')}
                    </button>
                    {line.customReadingText && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateLineReading(line.id, undefined);
                          onCancelReadingEdit();
                        }}
                        className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {t('editor.resetRuby')}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <div className="min-w-0 flex-1">
                    {displaySettings.readingMode === 'plain' ? (
                      <p
                        className="leading-relaxed text-slate-400"
                        style={{ fontSize: `${fontPx.sub}px` }}
                      >
                        <span className="mr-1.5 font-sans text-[10px] font-semibold text-slate-500">
                          {t('editor.readingPrefix')}
                        </span>
                        <span className={hasReadingDiff ? 'text-indigo-300/90' : 'text-slate-400'}>
                          {effectiveReading}
                        </span>
                      </p>
                    ) : (
                      <MorphemeReadingView
                        hoverGloss={displaySettings.showHoverGloss !== false}
                        furiganaLevel={
                          isFuriganaLevel(displaySettings.furiganaLevel)
                            ? displaySettings.furiganaLevel
                            : 'all'
                        }
                        mode={displaySettings.readingMode}
                        tokens={effectiveTokens}
                        fallbackText={effectiveReading}
                        fontSizePx={fontPx.body}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartReadingEdit(line)}
                    className="shrink-0 rounded p-1 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
                    title="この行の音声読み上げテキストを修正"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

            {/* 3段目：翻訳（多言語対訳・編集可能） */}
            {displaySettings.showTranslation &&
              (isEditingTranslation ? (
                <div className="space-y-1.5 pt-1 font-sans">
                  <textarea
                    value={translationDraft}
                    onChange={(e) => onChangeTranslationDraft(e.target.value)}
                    rows={2}
                    placeholder={`翻訳文 (${displaySettings.translationLang.toUpperCase()}) を入力...`}
                    style={{ fontFamily: translationCssFont, fontSize: `${fontPx.body}px` }}
                    className="w-full rounded-lg border border-sky-500/60 bg-slate-950 px-2.5 py-1.5 text-slate-100 focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCommitTranslationEdit(line)}
                      className="rounded-md bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                    >
                      {t('editor.save')}
                    </button>
                    <button
                      type="button"
                      onClick={onCancelTranslationEdit}
                      className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                    >
                      {t('editor.cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2 rounded-lg border border-sky-500/15 bg-sky-950/20 px-2.5 py-1.5">
                  <p
                    style={{
                      fontFamily: translationCssFont,
                      fontSize: `${
                        translationText
                          ? line.type === 'chapter'
                            ? fontPx.chapter
                            : fontPx.body
                          : fontPx.sub
                      }px`,
                    }}
                    className={`leading-relaxed ${
                      translationText && line.type === 'chapter' ? 'font-bold' : ''
                    }`}
                  >
                    <span className="mr-1.5 font-sans text-[10px] font-semibold text-sky-400">
                      {t('editor.translationPrefix', {
                        lang: displaySettings.translationLang.toUpperCase(),
                      })}
                    </span>
                    {translationText ? (
                      <span className="text-sky-100">{translationText}</span>
                    ) : (
                      <span className="font-sans italic text-slate-500">
                        {t('editor.untranslated')}
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onStartTranslationEdit(line)}
                    className="shrink-0 rounded p-1 text-slate-500 transition hover:bg-slate-800 hover:text-sky-200"
                    title="この行の翻訳を編集"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.line === next.line &&
    prev.dictionary === next.dictionary &&
    prev.preparedDictionary === next.preparedDictionary &&
    prev.tokens === next.tokens &&
    prev.characters === next.characters &&
    prev.characterEntry === next.characterEntry &&
    prev.displaySettings === next.displaySettings &&
    prev.fontPx === next.fontPx &&
    prev.translationCssFont === next.translationCssFont &&
    prev.isPlaying === next.isPlaying &&
    prev.isSynthesizing === next.isSynthesizing &&
    prev.isFindActive === next.isFindActive &&
    prev.isFindMatched === next.isFindMatched &&
    prev.isEditingReading === next.isEditingReading &&
    prev.readingDraft === next.readingDraft &&
    prev.isEditingTranslation === next.isEditingTranslation &&
    prev.translationDraft === next.translationDraft,
);

const MorphemeReadingView = React.memo<{
  mode: Exclude<ReadingDisplayMode, 'plain'>;
  tokens?: MorphemeToken[];
  fallbackText: string;
  fontSizePx: number;
  furiganaLevel?: FuriganaLevel;
  hoverGloss?: boolean;
}>(({ mode, tokens, fallbackText, fontSizePx, furiganaLevel = 'all', hoverGloss = false }) => {
  const { t } = useI18n();
  if (!tokens) {
    return (
      <p className="text-xs italic text-slate-500">
        {t('editor.analyzing')} ({fallbackText.slice(0, 24)}…)
      </p>
    );
  }

  if (mode === 'romaji-line') {
    const romajiSentence = tokens
      .map((t) => t.romaji)
      .join(' ')
      .replace(/\s+([、。！？,.!?」』）)])/g, '$1')
      .replace(/([「『（(])\s+/g, '$1');
    return (
      <p
        className="font-sans leading-relaxed text-indigo-200"
        style={{ fontSize: `${fontSizePx}px` }}
      >
        <span className="mr-1.5 text-[10px] font-semibold text-slate-500">Romaji:</span>
        {romajiSentence}
      </p>
    );
  }

  if (mode === 'furigana') {
    return (
      <p
        className="aozora-ruby-line aozora-ruby-furigana text-slate-200"
        style={{ fontSize: `${fontSizePx}px` }}
      >
        <RubyTokens tokens={tokens} furigana furiganaLevel={furiganaLevel} hover hoverGloss={hoverGloss} />
      </p>
    );
  }

  // romaji-ruby（Fun Japanese 風：各単語の上にヘボン式ローマ字ルビ）
  return (
    <p
      className="aozora-ruby-line aozora-ruby-romaji text-slate-100"
      style={{ fontSize: `${fontSizePx}px` }}
    >
      {tokens.map((t, idx) =>
        t.isSymbol || !t.romaji ? (
          <React.Fragment key={`${idx}-${t.surface}`}>{t.surface}</React.Fragment>
        ) : (
          <ruby key={`${idx}-${t.surface}`}>
            {t.surface}
            <rt>{t.romaji}</rt>
          </ruby>
        ),
      )}
    </p>
  );
});

/** その語に読みがある（漢字を含み、表記と読みが違う）か */
function tokenHasReading(tok: MorphemeToken): boolean {
  return tok.hasKanji && Boolean(tok.hiragana) && tok.hiragana !== tok.surface;
}

/**
 * 形態素ごとに本文を描く。
 * - furigana: ふりがなをつける（furiganaLevel で難しい漢字だけに絞れる）
 * - hover: ふりがなをつけなかった語に、マウスを乗せると読みを出す
 * - hoverGloss: ホバーの吹き出しに学習者辞書の意味（先頭2件まで）と
 *   JLPT レベルも出す（辞書に無い語は読みだけ）
 */
const RubyTokens = React.memo<{
  tokens: MorphemeToken[];
  furigana: boolean;
  furiganaLevel?: FuriganaLevel;
  hover: boolean;
  hoverGloss?: boolean;
}>(({ tokens, furigana, furiganaLevel = 'all', hover, hoverGloss = false }) => {
  const { locale } = useI18n();
  return (
    <>
      {tokens.map((tok, idx) => {
        const key = `${idx}-${tok.surface}`;
        if (!tokenHasReading(tok)) {
          return <React.Fragment key={key}>{tok.surface}</React.Fragment>;
        }
        if (furigana && needsFurigana(tok.surface, furiganaLevel)) {
          return (
            <ruby key={key}>
              {tok.surface}
              <rt>{tok.hiragana}</rt>
            </ruby>
          );
        }
        if (hover) {
          const tip = locale === 'ja' || !tok.romaji ? tok.hiragana : `${tok.hiragana} · ${tok.romaji}`;
          let gloss: string | undefined;
          if (hoverGloss) {
            const info = lookupLearnerWordForToken(tok);
            if (info) {
              const meaning = trimGlossSenses(info.gloss);
              gloss = info.jlpt != null ? `N${info.jlpt} · ${meaning}` : meaning;
            }
          }
          return (
            <span key={key} className="aozora-hover-word" data-reading={tip} data-gloss={gloss}>
              {tok.surface}
            </span>
          );
        }
        return <React.Fragment key={key}>{tok.surface}</React.Fragment>;
      })}
    </>
  );
});

const TogglePill: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({
  label,
  active,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
      active
        ? 'bg-indigo-600/30 text-indigo-200 ring-1 ring-indigo-500/50'
        : 'bg-slate-800/70 text-slate-500 hover:text-slate-300'
    }`}
  >
    {label}
  </button>
);

const LineTypeBadge: React.FC<{ type: ScriptLine['type']; character: string }> = ({
  type,
  character,
}) => {
  const { t } = useI18n();
  if (type === 'chapter') {
    return (
      <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
        {t('editor.badgeChapter')}
      </span>
    );
  }
  if (type === 'dialogue') {
    return (
      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
        {character}
      </span>
    );
  }
  return (
    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
      {character}
    </span>
  );
};
