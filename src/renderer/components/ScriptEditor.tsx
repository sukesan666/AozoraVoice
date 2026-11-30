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
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Repeat1,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { applyDictionary } from '@shared/aozoraParser';
import {
  FONT_PRESETS,
  resolveBodyCssFontFamily,
  resolveTranslationCssFontFamily,
} from '@shared/fonts';
import type {
  AozoraDocument,
  CastCharacter,
  DictionaryEntry,
  DisplaySettings,
  FontPresetId,
  FontSizeId,
  MorphemeToken,
  ReadingDisplayMode,
  ScriptLine,
  ThemeId,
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
  onUpdateLineReading: (lineId: string, customReading: string | undefined) => void;
  onUpdateLineTranslation: (lineId: string, lang: string, text: string) => void;
  onUpdateLineCharacter: (lineId: string, character: string) => void;
  onOpenExportModal: () => void;
  hasUnsavedChanges: boolean;
  savingLibrary: boolean;
  onSaveToLibrary: () => void;
  onOpenHelp: () => void;
}

const FONT_SIZE_CLASSES: Record<
  FontSizeId,
  { chapter: string; body: string; sub: string }
> = {
  sm: { chapter: 'text-sm', body: 'text-xs', sub: 'text-[11px]' },
  base: { chapter: 'text-base', body: 'text-sm', sub: 'text-xs' },
  lg: { chapter: 'text-lg', body: 'text-base', sub: 'text-sm' },
  xl: { chapter: 'text-xl', body: 'text-lg', sub: 'text-base' },
};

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
  onUpdateLineReading,
  onUpdateLineTranslation,
  onUpdateLineCharacter,
  onOpenExportModal,
  hasUnsavedChanges,
  savingLibrary,
  onSaveToLibrary,
  onOpenHelp,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [editingReadingId, setEditingReadingId] = useState<string | null>(null);
  const [readingDraft, setReadingDraft] = useState('');
  const [editingTranslationId, setEditingTranslationId] = useState<string | null>(null);
  const [translationDraft, setTranslationDraft] = useState('');
  const [morphemeMap, setMorphemeMap] = useState<Record<string, MorphemeToken[]>>({});
  const [analyzingMorphemes, setAnalyzingMorphemes] = useState(false);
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (!document) return;
        e.preventDefault();
        setFindOpen(true);
        window.setTimeout(() => {
          findInputRef.current?.focus();
          findInputRef.current?.select();
        }, 10);
      } else if (e.key === 'Escape' && findOpen) {
        setFindOpen(false);
      }
    };
    window.addEventListener('keydown', onFindShortcut);
    return () => window.removeEventListener('keydown', onFindShortcut);
  }, [document, findOpen]);

  // 作品が切り替わったら作品内検索クエリをクリア
  useEffect(() => {
    setFindQuery('');
    setFindCursor(0);
  }, [document?.id]);

  // 検索クエリ変更時にカーソルをリセットして最初のヒットへスクロール
  useEffect(() => {
    setFindCursor(0);
    if (matchedLineIndices.length > 0) {
      lineRefs.current[matchedLineIndices[0]]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
  }, [matchedLineIndices]);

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

  // 形態素解析モードが選択されている場合、未解析の行を40行ずつバックグラウンド解析
  useEffect(() => {
    const needMorphemes =
      displaySettings.readingMode !== 'plain' &&
      (displaySettings.showReadingText || displaySettings.writingMode === 'vertical');
    if (!document || !needMorphemes) {
      return;
    }

    const targets = document.lines
      .map((l) => l.displayText)
      .filter((txt) => txt.trim().length > 0 && !morphemeMap[txt]);

    if (targets.length === 0) return;

    let cancelled = false;
    setAnalyzingMorphemes(true);

    void (async () => {
      try {
        const BATCH = 40;
        for (let i = 0; i < targets.length; i += BATCH) {
          if (cancelled) break;
          const chunk = targets.slice(i, i + BATCH);
          const analyzed = await window.aozoraApi.analyzeMorphemesBatch(chunk);
          if (cancelled) break;
          setMorphemeMap((prev) => ({ ...prev, ...analyzed }));
        }
      } finally {
        if (!cancelled) setAnalyzingMorphemes(false);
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
    morphemeMap,
  ]);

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
  const sizeClass = FONT_SIZE_CLASSES[displaySettings.fontSize];
  const activeTheme: ThemeId = displaySettings.theme ?? 'default';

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
            <div className="flex items-center gap-2.5">
              <h2 className="truncate text-lg font-bold text-slate-100">{document.title}</h2>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                {document.author}
              </span>
            </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-400">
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

          {/* 文字サイズ */}
          <div className="inline-flex overflow-hidden rounded-md border border-slate-700 bg-slate-900">
              {(['sm', 'base', 'lg', 'xl'] as FontSizeId[]).map((sz) => {
                const active = displaySettings.fontSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onDisplaySettingsChange({ ...displaySettings, fontSize: sz })}
                    className={`px-2 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {t(`editor.size.${sz}`)}
                  </button>
                );
              })}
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
              if (e.key === 'Enter') {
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
            <div className={`space-x-reverse ${sizeClass.body}`}>
              {document.lines.map((line) => {
                const isPlaying = playingIndex === line.index;
                const isFindActive =
                  findOpen &&
                  matchedLineIndices.length > 0 &&
                  matchedLineIndices[findCursor] === line.index;
                const isFindMatched = findOpen && matchedLineIndices.includes(line.index);
                const tokens = morphemeMap[line.displayText];
                const useFurigana =
                  displaySettings.readingMode === 'furigana' && Boolean(tokens);

                return (
                  <p
                    key={line.id}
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
                    {useFurigana && tokens
                      ? tokens.map((tok, idx) =>
                          tok.hasKanji && tok.hiragana && tok.hiragana !== tok.surface ? (
                            <ruby key={`${idx}-${tok.surface}`}>
                              {tok.surface}
                              <rt>{tok.hiragana}</rt>
                            </ruby>
                          ) : (
                            <React.Fragment key={`${idx}-${tok.surface}`}>
                              {tok.surface}
                            </React.Fragment>
                          ),
                        )
                      : line.displayText}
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
          style={{ fontFamily: bodyCssFont }}
        >
          {document.lines.map((line) => {
            const isPlaying = playingIndex === line.index;
            const isSynthesizing = synthesizingIndex === line.index;
            const baseReading = line.customReadingText ?? line.readingText;
            const effectiveReading = applyDictionary(baseReading, dictionary);
            const hasReadingDiff = effectiveReading !== line.displayText;
            const isEditingReading = editingReadingId === line.id;
            const isEditingTranslation = editingTranslationId === line.id;
            const translationText = line.translations?.[displaySettings.translationLang] ?? '';
            const isFindActive =
              findOpen &&
              matchedLineIndices.length > 0 &&
              matchedLineIndices[findCursor] === line.index;
            const isFindMatched = findOpen && matchedLineIndices.includes(line.index);

            return (
              <div
                key={line.id}
                ref={(el) => {
                  lineRefs.current[line.index] = el;
                }}
                className={`group rounded-xl border p-3.5 transition ${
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
                          title="このセリフの話者を変更"
                        >
                          <option value="セリフ" className="bg-slate-900 text-slate-200">
                            セリフ（未割当）
                          </option>
                          {!characters.some((c) => c.name === line.character) &&
                            line.character !== 'セリフ' && (
                              <option value={line.character} className="bg-slate-900 text-amber-200">
                                {line.character}
                              </option>
                            )}
                          {characters.map((ch) => (
                            <option
                              key={ch.name}
                              value={ch.name}
                              className="bg-slate-900 text-amber-200"
                            >
                              {ch.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <LineTypeBadge type={line.type} character={line.character} />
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
                        className={`leading-relaxed ${
                          line.type === 'chapter'
                            ? `${sizeClass.chapter} font-bold text-indigo-200`
                            : line.type === 'dialogue'
                              ? `${sizeClass.body} text-amber-100`
                              : `${sizeClass.body} text-slate-100`
                        }`}
                      >
                        {line.displayText}
                      </p>
                    )}

                    {/* 2段目：読み（音声合成用・編集可能） */}
                    {displaySettings.showReadingText &&
                      (isEditingReading ? (
                        <div className="space-y-1.5 pt-1 font-sans">
                          <textarea
                            value={readingDraft}
                            onChange={(e) => setReadingDraft(e.target.value)}
                            rows={2}
                            className="w-full rounded-lg border border-indigo-500/60 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                            autoFocus
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => commitReadingEdit(line)}
                              className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                            >
                              {t('editor.save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingReadingId(null)}
                              className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                            >
                              {t('editor.cancel')}
                            </button>
                            {line.customReadingText && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateLineReading(line.id, undefined);
                                  setEditingReadingId(null);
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
                              <p className={`leading-relaxed text-slate-400 ${sizeClass.sub}`}>
                                <span className="mr-1.5 font-sans text-[10px] font-semibold text-slate-500">
                                  {t('editor.readingPrefix')}
                                </span>
                                <span
                                  className={
                                    hasReadingDiff ? 'text-indigo-300/90' : 'text-slate-400'
                                  }
                                >
                                  {effectiveReading}
                                </span>
                              </p>
                            ) : (
                              <MorphemeReadingView
                                mode={displaySettings.readingMode}
                                tokens={morphemeMap[line.displayText]}
                                fallbackText={effectiveReading}
                                sizeClass={sizeClass.body}
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => startReadingEdit(line)}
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
                            onChange={(e) => setTranslationDraft(e.target.value)}
                            rows={2}
                            placeholder={`翻訳文 (${displaySettings.translationLang.toUpperCase()}) を入力...`}
                            style={{ fontFamily: translationCssFont }}
                            className={`w-full rounded-lg border border-sky-500/60 bg-slate-950 px-2.5 py-1.5 text-slate-100 focus:outline-none ${sizeClass.body}`}
                            autoFocus
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => commitTranslationEdit(line)}
                              className="rounded-md bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                            >
                              {t('editor.save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTranslationId(null)}
                              className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                            >
                              {t('editor.cancel')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2 rounded-lg border border-sky-500/15 bg-sky-950/20 px-2.5 py-1.5">
                          <p
                            style={{ fontFamily: translationCssFont }}
                            className={`leading-relaxed ${
                              translationText
                                ? line.type === 'chapter'
                                  ? `${sizeClass.chapter} font-bold`
                                  : sizeClass.body
                                : sizeClass.sub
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
                            onClick={() => startTranslationEdit(line)}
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
          })}
        </div>
      </div>
      )}
    </main>
  );
};

const MorphemeReadingView: React.FC<{
  mode: Exclude<ReadingDisplayMode, 'plain'>;
  tokens?: MorphemeToken[];
  fallbackText: string;
  sizeClass: string;
}> = ({ mode, tokens, fallbackText, sizeClass }) => {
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
      <p className={`font-sans leading-relaxed text-indigo-200 ${sizeClass}`}>
        <span className="mr-1.5 text-[10px] font-semibold text-slate-500">Romaji:</span>
        {romajiSentence}
      </p>
    );
  }

  if (mode === 'furigana') {
    return (
      <p className={`aozora-ruby-line aozora-ruby-furigana text-slate-200 ${sizeClass}`}>
        {tokens.map((t, idx) =>
          t.hasKanji && t.hiragana && t.hiragana !== t.surface ? (
            <ruby key={`${idx}-${t.surface}`}>
              {t.surface}
              <rt>{t.hiragana}</rt>
            </ruby>
          ) : (
            <React.Fragment key={`${idx}-${t.surface}`}>{t.surface}</React.Fragment>
          ),
        )}
      </p>
    );
  }

  // romaji-ruby（Fun Japanese 風：各単語の上にヘボン式ローマ字ルビ）
  return (
    <p className={`aozora-ruby-line aozora-ruby-romaji text-slate-100 ${sizeClass}`}>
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
};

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
