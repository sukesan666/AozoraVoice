import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { AOZORA_SAMPLES } from '@shared/samples';
import { getEnginePreset, TTS_ENGINE_PRESETS, type TtsEngineId } from '@shared/ttsEngines';
import type {
  AiSettingsPublic,
  AiTaskProgressEvent,
  CastCharacter,
  DictionaryEntry,
  LibraryBookSummary,
  SaveAiSettingsRequest,
  SudachiDownloadProgress,
  SudachiStatus,
  TtsEngineStatus,
  TtsVoiceOption,
  TtsVoiceSettings,
} from '@shared/types';
import { AiCastPanel } from './AiCastPanel';
import { AozoraCatalogSearch } from './AozoraCatalogSearch';
import { useI18n } from '../i18n';

interface SidebarProps {
  engineUrls: Record<TtsEngineId, string>;
  onEngineUrlChange: (engine: TtsEngineId, url: string) => void;
  engineStatus: TtsEngineStatus;
  voices: TtsVoiceOption[];
  onRefreshEngine: () => void;
  checkingEngine: boolean;
  voiceSettings: TtsVoiceSettings;
  onVoiceSettingsChange: (next: TtsVoiceSettings) => void;
  onSelectEngine: (engine: TtsEngineId) => void;
  dictionary: DictionaryEntry[];
  onAddDictionary: (surface: string, reading: string) => void;
  onRemoveDictionary: (id: string) => void;
  onLoadUrl: (url: string) => void;
  onLoadLocalFile: () => void;
  onLoadDemo: () => void;
  loadingDoc: boolean;
  onInstallAivisHubModel: (input: string) => Promise<void>;
  onInstallAivisLocalModel: () => Promise<void>;
  installingAivisModel: boolean;
  onOpenExternalUrl: (url: string) => void;
  aiSettings: AiSettingsPublic;
  onSaveAiSettings: (req: SaveAiSettingsRequest) => Promise<void>;
  characters: CastCharacter[];
  onAssignCharacterVoice: (characterName: string, voiceId: string) => void;
  onAutoAssignVoices: () => void;
  onRunAutoCast: () => Promise<void>;
  translationLang: string;
  onTranslationLangChange: (lang: string) => void;
  onRunTranslate: (onlyMissing: boolean) => Promise<void>;
  aiRunning: boolean;
  aiProgress: AiTaskProgressEvent | null;
  onCancelAiTask: () => Promise<void>;
  hasDocument: boolean;
  libraryBooks: LibraryBookSummary[];
  currentDocumentId?: string;
  onOpenLibraryBook: (id: string) => void;
  onDeleteLibraryBook: (id: string) => void;
  onOpenAozoraBrowser: () => void;
  showSamples: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  engineUrls,
  onEngineUrlChange,
  engineStatus,
  voices,
  onRefreshEngine,
  checkingEngine,
  voiceSettings,
  onVoiceSettingsChange,
  onSelectEngine,
  dictionary,
  onAddDictionary,
  onRemoveDictionary,
  onLoadUrl,
  onLoadLocalFile,
  onLoadDemo,
  loadingDoc,
  onInstallAivisHubModel,
  onInstallAivisLocalModel,
  installingAivisModel,
  onOpenExternalUrl,
  aiSettings,
  onSaveAiSettings,
  characters,
  onAssignCharacterVoice,
  onAutoAssignVoices,
  onRunAutoCast,
  translationLang,
  onTranslationLangChange,
  onRunTranslate,
  aiRunning,
  aiProgress,
  onCancelAiTask,
  hasDocument,
  libraryBooks,
  currentDocumentId,
  onOpenLibraryBook,
  onDeleteLibraryBook,
  onOpenAozoraBrowser,
  showSamples,
}) => {
  const { locale, t } = useI18n();
  const showRomaji = locale !== 'ja';
  const [urlInput, setUrlInput] = useState('');
  const [dictSurface, setDictSurface] = useState('');
  const [dictReading, setDictReading] = useState('');
  const [aivisHubInput, setAivisHubInput] = useState('');
  const [activeTab, setActiveTab] = useState<'source' | 'voice' | 'ai' | 'dict'>('source');

  const currentPreset = getEnginePreset(voiceSettings.engine);
  const currentEngineUrl = engineUrls[voiceSettings.engine] ?? currentPreset.defaultUrl;

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onLoadUrl(urlInput.trim());
  };

  const handleDictSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictSurface.trim() || !dictReading.trim()) return;
    onAddDictionary(dictSurface.trim(), dictReading.trim());
    setDictSurface('');
    setDictReading('');
  };

  const handleAivisHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aivisHubInput.trim()) return;
    await onInstallAivisHubModel(aivisHubInput.trim());
    setAivisHubInput('');
  };

  return (
    <aside className="flex h-full w-88 shrink-0 flex-col border-r border-slate-800 bg-slate-900/80">
      {/* ヘッダー */}
      <div className="border-b border-slate-800 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-100">AozoraVoice</h1>
            <p className="text-[11px] text-slate-400">{t('app.subtitle')}</p>
          </div>
        </div>

        {/* TTSエンジン クイック選択＆接続バッジ */}
        <div className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <Cpu className="h-3.5 w-3.5 text-indigo-400" />
              <span>{t('tts.engineLabel')}</span>
            </div>
            <select
              value={voiceSettings.engine}
              onChange={(e) => onSelectEngine(e.target.value as TtsEngineId)}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {TTS_ENGINE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
            <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
              {engineStatus.connected ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate text-emerald-300">
                    {currentPreset.shortName} {t('tts.connected')}{' '}
                    {engineStatus.version ? `(${engineStatus.version})` : ''}
                  </span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate text-amber-300">
                    {currentPreset.shortName} {t('tts.disconnected')}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onRefreshEngine}
              disabled={checkingEngine}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${checkingEngine ? 'animate-spin' : ''}`} />
              {t('tts.recheck')}
            </button>
          </div>
          {!engineStatus.connected && (
            <p className="text-[11px] leading-relaxed text-slate-400">{currentPreset.guideHint}</p>
          )}
        </div>
      </div>

      {/* タブ切り替え */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-950/40 p-1 text-[11px]">
        <button
          type="button"
          onClick={() => setActiveTab('source')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition ${
            activeTab === 'source'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Globe className="h-3 w-3" />
          {t('tab.works')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('voice')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition ${
            activeTab === 'voice'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Volume2 className="h-3 w-3" />
          {t('tab.voice')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ai')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition ${
            activeTab === 'ai'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          {t('tab.ai')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('dict')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition ${
            activeTab === 'dict'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="h-3 w-3" />
          {t('tab.dict')}
        </button>
      </div>

      {/* タブ中身 */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'source' && (
          <div className="space-y-5">
            {/* マイライブラリ（保存済みの本） */}
            <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                  <BookMarked className="h-3.5 w-3.5 text-emerald-400" />
                  {t('library.title')} ({libraryBooks.length})
                </span>
              </div>

              {libraryBooks.length === 0 ? (
                <p className="text-[11px] leading-relaxed text-slate-400">
                  {t('library.emptyHint')}
                </p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {libraryBooks.map((book) => {
                    const isCurrent = book.id === currentDocumentId;
                    return (
                      <div
                        key={book.id}
                        className={`flex items-start gap-1.5 rounded-lg border p-2 transition ${
                          isCurrent
                            ? 'border-emerald-500/60 bg-emerald-950/40'
                            : 'border-slate-800 bg-slate-950/70 hover:border-emerald-500/40'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={loadingDoc}
                          onClick={() => onOpenLibraryBook(book.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-semibold text-slate-100">
                            {book.title}
                          </div>
                          {showRomaji && book.titleRomaji && (
                            <div className="truncate text-[10px] text-indigo-300/85">
                              {book.titleRomaji}
                            </div>
                          )}
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                            <span className="truncate">
                              {book.author}
                              {showRomaji && book.authorRomaji ? ` (${book.authorRomaji})` : ''}
                            </span>
                            <span>
                              • {book.lineCount} {t('library.linesUnit')}
                            </span>
                            {typeof book.lastLineIndex === 'number' &&
                              book.lastLineIndex > 0 &&
                              book.lineCount > 0 && (
                                <span className="rounded bg-indigo-500/20 px-1 text-[9px] font-medium text-indigo-300">
                                  {Math.min(
                                    100,
                                    Math.round(((book.lastLineIndex + 1) / book.lineCount) * 100),
                                  )}
                                  %
                                </span>
                              )}
                            {book.translatedLangs.map((lang) => (
                              <span
                                key={lang}
                                className="rounded bg-sky-500/20 px-1 py-0.2 text-[9px] text-sky-300"
                              >
                                {lang.toUpperCase()}
                              </span>
                            ))}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLibraryBook(book.id)}
                          className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title={t('library.deleteTitle')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 青空文庫 50音インデックス・ブラウザ起動ボタン */}
            <button
              type="button"
              onClick={onOpenAozoraBrowser}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500"
            >
              <BookOpen className="h-4 w-4" />
              {t('source.open50on')}
            </button>

            {/* 青空文庫 全作品カタログ検索 */}
            <AozoraCatalogSearch onSelectUrl={onLoadUrl} loadingDoc={loadingDoc} />

            {/* 青空文庫URL入力 */}
            <form onSubmit={handleUrlSubmit} className="space-y-2 border-t border-slate-800 pt-4">
              <label className="block text-xs font-semibold text-slate-300">
                {t('source.urlLabel')}
              </label>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.aozora.gr.jp/cards/..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loadingDoc || !urlInput.trim()}
                className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loadingDoc ? t('source.loading') : t('source.urlSubmit')}
              </button>
              <p className="text-[11px] text-slate-500">{t('source.urlHint')}</p>
            </form>

            {/* ローカルファイル */}
            <div className="space-y-2 border-t border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-300">{t('source.localTitle')}</div>
              <button
                type="button"
                onClick={onLoadLocalFile}
                disabled={loadingDoc}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                <FolderOpen className="h-4 w-4 text-indigo-400" />
                {t('source.localButton')}
              </button>
            </div>

            {/* クイックサンプル（メニューバー「表示」からオン/オフ可能） */}
            {showSamples && (
              <div className="space-y-2 border-t border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    {t('source.samplesTitle')}
                  </span>
                  <button
                    type="button"
                    onClick={onLoadDemo}
                    disabled={loadingDoc}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    <Sparkles className="h-3 w-3" />
                    {t('source.offlineDemo')}
                  </button>
                </div>
                <div className="space-y-2">
                  {AOZORA_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={loadingDoc}
                      onClick={() => onLoadUrl(sample.url)}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-left transition hover:border-indigo-500/50 hover:bg-slate-800/60 disabled:opacity-50"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">{sample.title}</span>
                        <span className="text-[11px] text-slate-400">{sample.author}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-500">
                        {sample.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'voice' && (
          <div className="space-y-5">
            {/* エンジン選択カード */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                {t('voice.engineSelect')}
              </label>
              <select
                value={voiceSettings.engine}
                onChange={(e) => onSelectEngine(e.target.value as TtsEngineId)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {TTS_ENGINE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] leading-relaxed text-slate-500">
                {currentPreset.description}
              </p>
            </div>

            {/* ナレーター話者 */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                {t('voice.narrator')}
              </label>
              <select
                value={voiceSettings.voiceId}
                onChange={(e) =>
                  onVoiceSettingsChange({ ...voiceSettings, voiceId: e.target.value })
                }
                disabled={voices.length === 0}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              >
                {voices.length === 0 ? (
                  <option value={voiceSettings.voiceId}>
                    {t('voice.noVoices', { engine: currentPreset.shortName })}
                  </option>
                ) : (
                  voices.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* セリフ専用話者 */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                {t('voice.dialogue')}
              </label>
              <select
                value={voiceSettings.dialogueVoiceId ?? ''}
                onChange={(e) =>
                  onVoiceSettingsChange({
                    ...voiceSettings,
                    dialogueVoiceId: e.target.value === '' ? null : e.target.value,
                  })
                }
                disabled={voices.length === 0}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              >
                <option value="">{t('voice.sameAsNarrator')}</option>
                {voices.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* AivisHub 追加モデル導入パネル（AivisSpeech選択時のみ） */}
            {currentPreset.supportsAivisHub && (
              <div className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-indigo-950/25 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-200">
                    {t('voice.aivisHubTitle')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenExternalUrl('https://hub.aivis-project.com/')}
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    {t('voice.aivisHubOpen')}
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  {t('voice.aivisHubDesc')}
                </p>

                <form onSubmit={(e) => void handleAivisHubSubmit(e)} className="space-y-2">
                  <input
                    type="text"
                    value={aivisHubInput}
                    onChange={(e) => setAivisHubInput(e.target.value)}
                    placeholder="https://hub.aivis-project.com/aivm-models/... / UUID"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="submit"
                      disabled={installingAivisModel || !aivisHubInput.trim()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {installingAivisModel ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {t('voice.aivisInstallUrl')}
                    </button>
                    <button
                      type="button"
                      disabled={installingAivisModel}
                      onClick={() => void onInstallAivisLocalModel()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {t('voice.aivisInstallFile')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* 音声パラメータ */}
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-300">{t('voice.paramsTitle')}</div>

              <SliderRow
                label={t('voice.speed')}
                value={voiceSettings.speedScale}
                min={0.5}
                max={2.0}
                step={0.05}
                display={`${voiceSettings.speedScale.toFixed(2)}x`}
                onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, speedScale: v })}
              />

              {currentPreset.supportsStyleWeight ? (
                <SliderRow
                  label={t('voice.styleWeight')}
                  value={voiceSettings.styleWeight}
                  min={0.0}
                  max={20.0}
                  step={0.5}
                  display={voiceSettings.styleWeight.toFixed(1)}
                  onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, styleWeight: v })}
                />
              ) : (
                <>
                  <SliderRow
                    label={t('voice.pitch')}
                    value={voiceSettings.pitchScale}
                    min={-0.15}
                    max={0.15}
                    step={0.01}
                    display={voiceSettings.pitchScale.toFixed(2)}
                    onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, pitchScale: v })}
                  />
                  <SliderRow
                    label={t('voice.intonation')}
                    value={voiceSettings.intonationScale}
                    min={0.0}
                    max={2.0}
                    step={0.05}
                    display={voiceSettings.intonationScale.toFixed(2)}
                    onChange={(v) =>
                      onVoiceSettingsChange({ ...voiceSettings, intonationScale: v })
                    }
                  />
                </>
              )}
            </div>

            {/* 間（ポーズ）設定 */}
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-300">{t('voice.pausesTitle')}</div>
              <SliderRow
                label={t('voice.pauseSentence')}
                value={voiceSettings.pauseSentenceMs}
                min={0}
                max={1500}
                step={50}
                display={t('voice.seconds', {
                  sec: (voiceSettings.pauseSentenceMs / 1000).toFixed(2),
                })}
                onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, pauseSentenceMs: v })}
              />
              <SliderRow
                label={t('voice.pauseParagraph')}
                value={voiceSettings.pauseParagraphMs}
                min={0}
                max={2500}
                step={50}
                display={t('voice.seconds', {
                  sec: (voiceSettings.pauseParagraphMs / 1000).toFixed(2),
                })}
                onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, pauseParagraphMs: v })}
              />
              <SliderRow
                label={t('voice.pauseChapter')}
                value={voiceSettings.pauseChapterMs}
                min={0}
                max={3500}
                step={100}
                display={t('voice.seconds', {
                  sec: (voiceSettings.pauseChapterMs / 1000).toFixed(2),
                })}
                onChange={(v) => onVoiceSettingsChange({ ...voiceSettings, pauseChapterMs: v })}
              />
            </div>

            {/* 接続先URL */}
            <div className="space-y-1.5 border-t border-slate-800 pt-4">
              <label className="block text-xs font-semibold text-slate-300">
                {t('voice.endpointLabel', { engine: currentPreset.name })}
              </label>
              <input
                type="text"
                value={currentEngineUrl}
                onChange={(e) => onEngineUrlChange(voiceSettings.engine, e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <AiCastPanel
            aiSettings={aiSettings}
            onSaveAiSettings={onSaveAiSettings}
            characters={characters}
            characterVoiceMap={voiceSettings.characterVoiceMap ?? {}}
            voices={voices}
            onAssignCharacterVoice={onAssignCharacterVoice}
            onAutoAssignVoices={onAutoAssignVoices}
            onRunAutoCast={onRunAutoCast}
            translationLang={translationLang}
            onTranslationLangChange={onTranslationLangChange}
            onRunTranslate={onRunTranslate}
            aiRunning={aiRunning}
            aiProgress={aiProgress}
            onCancelAiTask={onCancelAiTask}
            hasDocument={hasDocument}
          />
        )}

        {activeTab === 'dict' && (
          <div className="space-y-4">
            <SudachiStatusCard />

            <p className="text-[11px] leading-relaxed text-slate-400">{t('dict.desc')}</p>

            <form onSubmit={handleDictSubmit} className="space-y-2">
              <input
                type="text"
                value={dictSurface}
                onChange={(e) => setDictSurface(e.target.value)}
                placeholder={t('dict.surfacePlaceholder')}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={dictReading}
                onChange={(e) => setDictReading(e.target.value)}
                placeholder={t('dict.readingPlaceholder')}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!dictSurface.trim() || !dictReading.trim()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('dict.add')}
              </button>
            </form>

            <div className="space-y-1.5">
              {dictionary.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                  {t('dict.empty')}
                </div>
              ) : (
                dictionary.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-100">{entry.surface}</span>
                      <span className="mx-1.5 text-slate-500">→</span>
                      <span className="text-indigo-300">{entry.reading}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveDictionary(entry.id)}
                      className="text-slate-500 hover:text-rose-400"
                      title={t('ai.delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

const SudachiStatusCard: React.FC = () => {
  const { locale } = useI18n();
  const [status, setStatus] = useState<SudachiStatus | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<SudachiDownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.aozoraApi?.getSudachiStatus?.().then(setStatus).catch(() => {});
    const off = window.aozoraApi?.onSudachiProgress?.((p) => {
      setProgress(p);
    });
    return () => {
      off?.();
    };
  }, []);

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      const next = await window.aozoraApi.downloadSudachiFullDict();
      setStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setDownloading(false);
      setProgress(null);
    }
  };

  const isJa = locale === 'ja';

  return (
    <div className="space-y-2 rounded-xl border border-indigo-500/25 bg-indigo-950/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-indigo-200">
          {isJa ? '形態素解析エンジン (ルビ精度)' : 'Morphological Engine (Ruby)'}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            status?.activeEngine === 'sudachi'
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {status?.activeEngine === 'sudachi'
            ? `Sudachi (${status.dictionaryEdition ?? 'full'})`
            : 'kuromoji'}
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        {status?.activeEngine === 'sudachi'
          ? isJa
            ? 'Rust版 Sudachi + SudachiDict full が常駐稼働中です（古語・固有名詞の高精度ルビに対応）。'
            : 'Rust Sudachi + SudachiDict full is active for high-accuracy Furigana & Romaji ruby.'
          : isJa
            ? 'SudachiDict full（約121MB・Apache-2.0）を導入すると、人名・固有名詞・文語のルビ精度が大幅に向上します。'
            : 'Download SudachiDict full (~121 MB, Apache-2.0) for higher-accuracy Furigana & Romaji ruby.'}
      </p>

      {!status?.hasDictionary && (
        <div className="space-y-1.5">
          {downloading ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-indigo-200">
                <span className="truncate">{progress?.message ?? 'Downloading...'}</span>
                <span className="font-mono">{progress?.percent ?? 0}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-indigo-500 transition-all"
                  style={{ width: `${progress?.percent ?? 0}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => void window.aozoraApi.cancelSudachiDownload()}
                className="text-[10px] text-rose-300 underline hover:text-rose-200"
              >
                {isJa ? 'ダウンロードを中止' : 'Cancel download'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" />
              {isJa
                ? 'SudachiDict full をダウンロード (121MB)'
                : 'Download SudachiDict full (121 MB)'}
            </button>
          )}
        </div>
      )}

      {status?.hasDictionary && !status?.hasBinary && (
        <p className="text-[10px] leading-snug text-amber-300">
          {isJa
            ? '※ 辞書は導入済みですが sudachi バイナリが見つからないため kuromoji で動作中です（リリース版には自動同梱されます）。'
            : 'Dictionary installed, but sudachi binary not found (bundled automatically in release builds).'}
        </p>
      )}

      {error && <p className="text-[10px] text-rose-300">{error}</p>}
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono text-slate-200">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-indigo-500"
    />
  </div>
);
