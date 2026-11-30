import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, X } from 'lucide-react';
import { applyDictionary } from '@shared/aozoraParser';
import { MENU_MESSAGES } from '@shared/locales';
import { DEFAULT_ENGINE_URLS, getEnginePreset, type TtsEngineId } from '@shared/ttsEngines';
import type {
  AiSettingsPublic,
  AiTaskProgressEvent,
  AozoraDocument,
  AppUpdateInfo,
  CastCharacter,
  DictionaryEntry,
  DisplaySettings,
  LibraryBookSummary,
  SaveAiSettingsRequest,
  SavedBookProject,
  ScriptLine,
  TtsEngineStatus,
  TtsVoiceOption,
  TtsVoiceSettings,
} from '@shared/types';
import { AozoraBrowserModal } from './components/AozoraBrowserModal';
import { ExportModal } from './components/ExportModal';
import { HelpModal } from './components/HelpModal';
import { ScriptEditor } from './components/ScriptEditor';
import { Sidebar } from './components/Sidebar';
import { UnsavedConfirmModal } from './components/UnsavedConfirmModal';
import { useI18n, type MessageKey } from './i18n';

type NoticePayload =
  | string
  | { key: MessageKey; params?: Record<string, string | number> }
  | null;

const DISPLAY_SETTINGS_KEY = 'aozora-voice:display-settings';
const BOOKMARKS_STORAGE_KEY = 'aozora-voice:bookmarks';

function loadBookmarkForDoc(docId: string): number | null {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, number>;
    const val = map[docId];
    return typeof val === 'number' && Number.isInteger(val) && val >= 0 ? val : null;
  } catch {
    return null;
  }
}

function saveBookmarkForDoc(docId: string, lineIndex: number) {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[docId] = lineIndex;
    localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // 無視
  }
}

const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  fontPreset: 'serif',
  fontSize: 'base',
  readingMode: 'plain',
  writingMode: 'horizontal',
  showDisplayText: true,
  showReadingText: true,
  showTranslation: false,
  translationLang: 'en',
  showSamples: true,
  theme: 'default',
};

const DEFAULT_AI_SETTINGS: AiSettingsPublic = {
  llmProvider: 'gemini',
  translationProvider: 'gemini',
  geminiModel: 'gemini-3.8-flash',
  openaiModel: 'gpt-4o-mini',
  localBaseUrl: 'http://127.0.0.1:11434/v1',
  localModel: '',
  hasGeminiKey: false,
  hasOpenAiKey: false,
  hasDeepLKey: false,
  hasLocalApiKey: false,
};

function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(DISPLAY_SETTINGS_KEY);
    if (!raw) return DEFAULT_DISPLAY_SETTINGS;
    return { ...DEFAULT_DISPLAY_SETTINGS, ...(JSON.parse(raw) as Partial<DisplaySettings>) };
  } catch {
    return DEFAULT_DISPLAY_SETTINGS;
  }
}

const DEFAULT_VOICE_SETTINGS: TtsVoiceSettings = {
  engine: 'voicevox',
  voiceId: '3',
  dialogueVoiceId: null,
  characterVoiceMap: {},
  speedScale: 1.0,
  pitchScale: 0.0,
  intonationScale: 1.0,
  volumeScale: 1.0,
  styleWeight: 5.0,
  pauseSentenceMs: 350,
  pauseParagraphMs: 750,
  pauseChapterMs: 1600,
};

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export default function App() {
  const { locale, t } = useI18n();
  const [engineUrls, setEngineUrls] = useState<Record<TtsEngineId, string>>({
    ...DEFAULT_ENGINE_URLS,
  });
  const [voiceSettings, setVoiceSettings] = useState<TtsVoiceSettings>(DEFAULT_VOICE_SETTINGS);
  const [engineStatus, setEngineStatus] = useState<TtsEngineStatus>({
    engine: 'voicevox',
    connected: false,
    baseUrl: DEFAULT_ENGINE_URLS.voicevox,
  });
  const [voices, setVoices] = useState<TtsVoiceOption[]>([]);
  const [checkingEngine, setCheckingEngine] = useState(false);
  const [installingAivisModel, setInstallingAivisModel] = useState(false);

  const [document, setDocument] = useState<AozoraDocument | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [errorMessage, setErrorMessage] = useState<NoticePayload>(null);
  const [infoMessage, setInfoMessage] = useState<NoticePayload>(null);

  const renderNotice = (payload: NoticePayload): string | null => {
    if (!payload) return null;
    if (typeof payload === 'string') return payload;
    return t(payload.key, payload.params);
  };

  const [dictionary, setDictionary] = useState<DictionaryEntry[]>([]);
  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(loadDisplaySettings);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [browserModalOpen, setBrowserModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [speechSource, setSpeechSource] = useState<'original' | 'translation'>('original');

  // Phase 3 & 4: AI設定・配役・翻訳
  const [aiSettings, setAiSettings] = useState<AiSettingsPublic>(DEFAULT_AI_SETTINGS);
  const [characters, setCharacters] = useState<CastCharacter[]>([]);
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState<AiTaskProgressEvent | null>(null);

  // マイライブラリ & 未保存変更ガード
  const [libraryBooks, setLibraryBooks] = useState<LibraryBookSummary[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savingLibrary, setSavingLibrary] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => Promise<void> | void) | null>(null);

  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [synthesizingIndex, setSynthesizingIndex] = useState<number | null>(null);
  const [isContinuousPlaying, setIsContinuousPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [repeatSingleLine, setRepeatSingleLine] = useState(false);
  const [bookmarkIndex, setBookmarkIndex] = useState<number | null>(null);

  // 再生制御用 Ref
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playSessionRef = useRef(0);
  const pauseTimerRef = useRef<number | null>(null);
  const pendingNextIndexRef = useRef<number | null>(null);
  const pausedNextIndexRef = useRef<number | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const MAX_AUDIO_CACHE_SIZE = 150;
  const repeatSingleLineRef = useRef(repeatSingleLine);
  const playingIndexRef = useRef<number | null>(playingIndex);
  const bookmarkIndexRef = useRef<number | null>(bookmarkIndex);
  const isContinuousPlayingRef = useRef(isContinuousPlaying);

  repeatSingleLineRef.current = repeatSingleLine;
  playingIndexRef.current = playingIndex;
  bookmarkIndexRef.current = bookmarkIndex;
  isContinuousPlayingRef.current = isContinuousPlaying;

  const clearAudioCache = useCallback(() => {
    audioCacheRef.current.forEach((blobUrl) => URL.revokeObjectURL(blobUrl));
    audioCacheRef.current.clear();
  }, []);

  // 最新の状態を非同期再生ループから参照するための Ref
  const documentRef = useRef<AozoraDocument | null>(null);
  const voiceSettingsRef = useRef<TtsVoiceSettings>(voiceSettings);
  const dictionaryRef = useRef<DictionaryEntry[]>(dictionary);
  const engineUrlsRef = useRef<Record<TtsEngineId, string>>(engineUrls);
  const speechSourceRef = useRef<'original' | 'translation'>(speechSource);
  const translationLangRef = useRef<string>(displaySettings.translationLang);
  const charactersRef = useRef<CastCharacter[]>(characters);

  documentRef.current = document;
  voiceSettingsRef.current = voiceSettings;
  dictionaryRef.current = dictionary;
  engineUrlsRef.current = engineUrls;
  speechSourceRef.current = speechSource;
  translationLangRef.current = displaySettings.translationLang;
  charactersRef.current = characters;

  const handleDisplaySettingsChange = useCallback((next: DisplaySettings) => {
    setDisplaySettings(next);
    try {
      localStorage.setItem(DISPLAY_SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // 無視
    }
  }, []);

  // メニューバー「表示」の「名作サンプルを表示」チェック状態と同期
  useEffect(() => {
    window.aozoraApi?.setShowSamplesMenu?.(displaySettings.showSamples ?? true);
  }, [displaySettings.showSamples]);

  // テーマカラーを <html data-theme="..."> に適用＆Electronメニューと同期
  useEffect(() => {
    const activeTheme = displaySettings.theme ?? 'default';
    window.document.documentElement.dataset.theme = activeTheme;
    window.aozoraApi?.setThemeMenu?.(activeTheme);
  }, [displaySettings.theme]);

  useEffect(() => {
    const offSamples = window.aozoraApi?.onToggleShowSamples?.((show) => {
      setDisplaySettings((prev) => {
        const next = { ...prev, showSamples: show };
        try {
          localStorage.setItem(DISPLAY_SETTINGS_KEY, JSON.stringify(next));
        } catch {
          // 無視
        }
        return next;
      });
    });
    const offTheme = window.aozoraApi?.onChangeTheme?.((theme) => {
      setDisplaySettings((prev) => {
        const next = { ...prev, theme };
        try {
          localStorage.setItem(DISPLAY_SETTINGS_KEY, JSON.stringify(next));
        } catch {
          // 無視
        }
        return next;
      });
    });
    const offUpdate = window.aozoraApi?.onUpdateAvailable?.((info) => {
      if (info.hasUpdate) {
        setUpdateInfo(info);
      }
    });
    return () => {
      offSamples?.();
      offTheme?.();
      offUpdate?.();
    };
  }, []);

  const refreshEngine = useCallback(async (targetEngine?: TtsEngineId, targetUrl?: string) => {
    const engine = targetEngine ?? voiceSettingsRef.current.engine;
    const baseUrl = targetUrl ?? engineUrlsRef.current[engine];
    setCheckingEngine(true);

    try {
      const status = await window.aozoraApi.checkTtsEngine(engine, baseUrl);
      setEngineStatus(status);

      if (status.connected) {
        const list = await window.aozoraApi.getTtsVoices(engine, baseUrl);
        setVoices(list);

        if (list.length > 0) {
          const ids = new Set(list.map((v) => v.id));
          setVoiceSettings((prev) => {
            if (prev.engine !== engine) return prev;
            const nextVoiceId = ids.has(prev.voiceId) ? prev.voiceId : list[0].id;
            const nextDialogueId =
              prev.dialogueVoiceId && ids.has(prev.dialogueVoiceId) ? prev.dialogueVoiceId : null;
            return {
              ...prev,
              voiceId: nextVoiceId,
              dialogueVoiceId: nextDialogueId,
            };
          });
        }
      } else {
        setVoices([]);
      }
    } catch (err) {
      setVoices([]);
      setEngineStatus({
        engine,
        connected: false,
        baseUrl,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setCheckingEngine(false);
    }
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const list = await window.aozoraApi.listLibraryBooks();
      setLibraryBooks(list);
    } catch {
      // 無視
    }
  }, []);

  const saveCurrentToLibrary = useCallback(async (): Promise<boolean> => {
    const doc = documentRef.current;
    if (!doc) return true;
    setSavingLibrary(true);
    setErrorMessage(null);
    try {
      const settings = voiceSettingsRef.current;
      const project: SavedBookProject = {
        id: doc.id,
        savedAt: new Date().toISOString(),
        document: doc,
        characters: charactersRef.current,
        characterVoiceMap: settings.characterVoiceMap ?? {},
        dictionary: dictionaryRef.current,
        engine: settings.engine,
        voiceId: settings.voiceId,
        dialogueVoiceId: settings.dialogueVoiceId,
        lastLineIndex: playingIndexRef.current ?? bookmarkIndexRef.current ?? undefined,
      };
      await window.aozoraApi.saveLibraryBook(project);
      setHasUnsavedChanges(false);
      await refreshLibrary();
      setInfoMessage({ key: 'notice.savedLibrary', params: { title: doc.title } });
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : { key: 'notice.saveFailed' },
      );
      return false;
    } finally {
      setSavingLibrary(false);
    }
  }, [refreshLibrary]);

  // 未保存状態をメインプロセスへ同期（ウィンドウ終了時の確認ダイアログ用）
  useEffect(() => {
    window.aozoraApi.setUnsavedState(hasUnsavedChanges, document?.title);
  }, [hasUnsavedChanges, document?.title]);

  // Ctrl+S / Cmd+S ショートカットで即保存
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (documentRef.current) {
          void saveCurrentToLibrary();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveCurrentToLibrary]);

  // ウィンドウ終了時の「保存して終了」リクエストを処理
  useEffect(() => {
    const unsub = window.aozoraApi.onRequestSaveBeforeClose(async () => {
      const ok = await saveCurrentToLibrary();
      window.aozoraApi.notifySaveBeforeCloseDone(ok);
    });
    return () => unsub();
  }, [saveCurrentToLibrary]);

  // 起動時に初期エンジン接続確認・AI設定ロード・ライブラリ一覧・オフラインデモ自動ロード
  useEffect(() => {
    void refreshEngine('voicevox', DEFAULT_ENGINE_URLS.voicevox);
    void (async () => {
      try {
        const [demo, ai, libs] = await Promise.all([
          window.aozoraApi.loadBuiltInDemo(),
          window.aozoraApi.getAiSettings(),
          window.aozoraApi.listLibraryBooks(),
        ]);
        setDocument(demo);
        const demoBm = loadBookmarkForDoc(demo.id);
        setBookmarkIndex(demoBm !== null && demoBm < demo.lines.length ? demoBm : null);
        setAiSettings(ai);
        setLibraryBooks(libs);
        setHasUnsavedChanges(false);
      } catch {
        // 初期化失敗時は空のままにする
      }
    })();

    const unsubscribeAi = window.aozoraApi.onAiProgress((ev) => {
      setAiProgress(ev);
    });

    return () => {
      unsubscribeAi();
      audioCacheRef.current.forEach((blobUrl) => URL.revokeObjectURL(blobUrl));
      audioCacheRef.current.clear();
    };
  }, [refreshEngine]);

  const stopPlayback = useCallback(() => {
    playSessionRef.current += 1;
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    pendingNextIndexRef.current = null;
    pausedNextIndexRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    setIsContinuousPlaying(false);
    setIsPaused(false);
    setSynthesizingIndex(null);
    setPlayingIndex(null);
  }, []);

  const handleSelectEngine = useCallback(
    (nextEngine: TtsEngineId) => {
      stopPlayback();
      setErrorMessage(null);
      setInfoMessage(null);
      setVoiceSettings((prev) => ({
        ...prev,
        engine: nextEngine,
        voiceId: '',
        dialogueVoiceId: null,
        characterVoiceMap: {},
      }));
      void refreshEngine(nextEngine, engineUrlsRef.current[nextEngine]);
    },
    [refreshEngine, stopPlayback],
  );

  const handleEngineUrlChange = useCallback((engine: TtsEngineId, url: string) => {
    setEngineUrls((prev) => ({ ...prev, [engine]: url }));
  }, []);

  const resolveVoiceId = useCallback((line: ScriptLine, settings: TtsVoiceSettings): string => {
    if (line.voiceIdOverride) return line.voiceIdOverride;
    const charVoice = line.character ? settings.characterVoiceMap?.[line.character] : undefined;
    if (charVoice) return charVoice;
    if (line.type === 'dialogue' && settings.dialogueVoiceId) {
      return settings.dialogueVoiceId;
    }
    return settings.voiceId;
  }, []);

  const getOrSynthesizeAudioUrl = useCallback(
    async (line: ScriptLine): Promise<string> => {
      const settings = voiceSettingsRef.current;
      const baseUrl = engineUrlsRef.current[settings.engine];
      const voiceId = resolveVoiceId(line, settings);

      const useTranslation = speechSourceRef.current === 'translation';
      const translatedText = line.translations?.[translationLangRef.current]?.trim();
      const baseReading =
        useTranslation && translatedText
          ? translatedText
          : (line.customReadingText ?? line.readingText);
      const textToSpeak = useTranslation
        ? baseReading
        : applyDictionary(baseReading, dictionaryRef.current);

      const cacheKey = [
        settings.engine,
        baseUrl,
        voiceId,
        settings.speedScale,
        settings.pitchScale,
        settings.intonationScale,
        settings.volumeScale,
        settings.styleWeight,
        textToSpeak,
      ].join('|');

      const cached = audioCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const res = await window.aozoraApi.synthesizeSpeech({
        engine: settings.engine,
        baseUrl,
        text: textToSpeak,
        voiceId,
        speedScale: settings.speedScale,
        pitchScale: settings.pitchScale,
        intonationScale: settings.intonationScale,
        volumeScale: settings.volumeScale,
        styleWeight: settings.styleWeight,
      });

      const blobUrl = base64ToBlobUrl(res.audioBase64, res.mimeType);
      if (audioCacheRef.current.size >= MAX_AUDIO_CACHE_SIZE) {
        const oldestKey = audioCacheRef.current.keys().next().value;
        if (oldestKey !== undefined) {
          const oldestUrl = audioCacheRef.current.get(oldestKey);
          if (oldestUrl) URL.revokeObjectURL(oldestUrl);
          audioCacheRef.current.delete(oldestKey);
        }
      }
      audioCacheRef.current.set(cacheKey, blobUrl);
      return blobUrl;
    },
    [resolveVoiceId],
  );

  const playLineCore = useCallback(
    async (index: number, continuous: boolean, sessionId: number) => {
      const doc = documentRef.current;
      if (!doc || index < 0 || index >= doc.lines.length) {
        if (sessionId === playSessionRef.current) {
          stopPlayback();
        }
        return;
      }

      const line = doc.lines[index];
      setSynthesizingIndex(index);

      try {
        const audioUrl = await getOrSynthesizeAudioUrl(line);
        if (sessionId !== playSessionRef.current) return;

        setSynthesizingIndex(null);
        setPlayingIndex(index);
        setBookmarkIndex(index);
        saveBookmarkForDoc(doc.id, index);

        if (continuous && !repeatSingleLineRef.current && index + 1 < doc.lines.length) {
          void getOrSynthesizeAudioUrl(doc.lines[index + 1]).catch(() => {});
        }

        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onended = () => {
          if (sessionId !== playSessionRef.current) return;
          // 1行リピートモード（シャドーイング練習）
          if (repeatSingleLineRef.current) {
            const repeatDelay = Math.max(400, voiceSettingsRef.current.pauseSentenceMs);
            pendingNextIndexRef.current = index;
            pauseTimerRef.current = window.setTimeout(() => {
              pauseTimerRef.current = null;
              pendingNextIndexRef.current = null;
              if (sessionId !== playSessionRef.current) return;
              void playLineCore(index, continuous, sessionId);
            }, repeatDelay);
            return;
          }

          if (!continuous) {
            setPlayingIndex(null);
            return;
          }

          const settings = voiceSettingsRef.current;
          const pauseMs =
            line.type === 'chapter'
              ? settings.pauseChapterMs
              : line.isParagraphEnd
                ? settings.pauseParagraphMs
                : settings.pauseSentenceMs;

          pendingNextIndexRef.current = index + 1;
          pauseTimerRef.current = window.setTimeout(() => {
            pauseTimerRef.current = null;
            pendingNextIndexRef.current = null;
            if (sessionId !== playSessionRef.current) return;
            void playLineCore(index + 1, true, sessionId);
          }, pauseMs);
        };

        audio.onerror = () => {
          if (sessionId !== playSessionRef.current) return;
          setErrorMessage({ key: 'notice.audioPlayError' });
          stopPlayback();
        };

        await audio.play();
      } catch (err) {
        if (sessionId !== playSessionRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        const engineName = getEnginePreset(voiceSettingsRef.current.engine).name;
        setErrorMessage({ key: 'notice.ttsError', params: { engine: engineName, error: msg } });
        stopPlayback();
      }
    },
    [getOrSynthesizeAudioUrl, stopPlayback],
  );

  const handlePlaySingleLine = useCallback(
    (index: number) => {
      stopPlayback();
      const sessionId = playSessionRef.current;
      setErrorMessage(null);
      void playLineCore(index, false, sessionId);
    },
    [playLineCore, stopPlayback],
  );

  const handleStartContinuous = useCallback(
    (startIndex: number) => {
      stopPlayback();
      const sessionId = playSessionRef.current;
      setErrorMessage(null);
      setIsContinuousPlaying(true);
      setIsPaused(false);
      void playLineCore(startIndex, true, sessionId);
    },
    [playLineCore, stopPlayback],
  );

  const handleTogglePause = useCallback(() => {
    // 無音タイマー（間）待機中に一時停止された場合
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
      pausedNextIndexRef.current = pendingNextIndexRef.current;
      pendingNextIndexRef.current = null;
      setIsPaused(true);
      return;
    }

    // 無音待ちで一時停止していた状態からの再開
    if (pausedNextIndexRef.current !== null) {
      const nextIndex = pausedNextIndexRef.current;
      pausedNextIndexRef.current = null;
      setIsPaused(false);
      void playLineCore(nextIndex, true, playSessionRef.current);
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
      setIsPaused(false);
    } else {
      audio.pause();
      setIsPaused(true);
    }
  }, [playLineCore]);

  // 再生・シャドーイング用キーボードショートカット（Space / ↑ / ↓ / R）
  useEffect(() => {
    const onPlaybackKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const doc = documentRef.current;
      if (!doc || doc.lines.length === 0) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isContinuousPlayingRef.current || playingIndexRef.current !== null) {
          handleTogglePause();
        } else {
          handleStartContinuous(bookmarkIndexRef.current ?? 0);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const cur = playingIndexRef.current ?? bookmarkIndexRef.current ?? 0;
        const prevIdx = Math.max(0, cur - 1);
        if (isContinuousPlayingRef.current) {
          handleStartContinuous(prevIdx);
        } else {
          handlePlaySingleLine(prevIdx);
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const cur = playingIndexRef.current ?? bookmarkIndexRef.current ?? -1;
        const nextIdx = Math.min(doc.lines.length - 1, cur + 1);
        if (isContinuousPlayingRef.current) {
          handleStartContinuous(nextIdx);
        } else {
          handlePlaySingleLine(nextIdx);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        const cur = playingIndexRef.current ?? bookmarkIndexRef.current ?? 0;
        handlePlaySingleLine(cur);
      }
    };
    window.addEventListener('keydown', onPlaybackKeyDown);
    return () => window.removeEventListener('keydown', onPlaybackKeyDown);
  }, [handlePlaySingleLine, handleStartContinuous, handleTogglePause]);

  // Phase 3 & 4 ハンドラ
  const handleSaveAiSettings = async (req: SaveAiSettingsRequest) => {
    setErrorMessage(null);
    try {
      const updated = await window.aozoraApi.saveAiSettings(req);
      setAiSettings(updated);
      setInfoMessage({ key: 'notice.savedAiSettings' });
      if (voiceSettingsRef.current.engine === 'openai-tts') {
        await refreshEngine('openai-tts', engineUrlsRef.current['openai-tts']);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : { key: 'notice.saveFailed' });
    }
  };

  const handleRunAutoCast = async () => {
    if (!document) return;
    const sourceDocId = document.id;
    setAiRunning(true);
    setErrorMessage(null);
    setInfoMessage(null);
    setAiProgress({
      task: 'cast',
      current: 0,
      total: document.lines.length,
      message: 'AIによる登場人物の推定を開始しています...',
    });

    try {
      const res = await window.aozoraApi.runAutoCast(document);
      if (documentRef.current?.id !== sourceDocId) {
        return;
      }
      setCharacters(res.characters);
      setDocument((prev) => {
        if (!prev || prev.id !== sourceDocId) return prev;
        return {
          ...prev,
          lines: prev.lines.map((line) => {
            const assigned = res.assignments[line.index];
            return assigned ? { ...line, character: assigned } : line;
          }),
        };
      });
      setHasUnsavedChanges(true);
      setInfoMessage(
        res.cancelled
          ? { key: 'notice.castCancelled' }
          : { key: 'notice.castDone', params: { count: res.characters.length } },
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : { key: 'notice.loadFailed' });
    } finally {
      setAiRunning(false);
      setAiProgress(null);
    }
  };

  const handleAssignCharacterVoice = (characterName: string, voiceId: string) => {
    setVoiceSettings((prev) => {
      const nextMap = { ...(prev.characterVoiceMap ?? {}) };
      if (voiceId) {
        nextMap[characterName] = voiceId;
      } else {
        delete nextMap[characterName];
      }
      return { ...prev, characterVoiceMap: nextMap };
    });
    setHasUnsavedChanges(true);
  };

  const handleAutoAssignVoices = () => {
    if (voices.length === 0 || characters.length === 0) return;
    // ナレーターの声を除外しつつ、なるべく異なる話者名を割り当てる
    const narratorVoiceId = voiceSettings.voiceId;
    const uniqueBySpeaker: TtsVoiceOption[] = [];
    const seenSpeakers = new Set<string>();
    for (const v of voices) {
      if (v.id === narratorVoiceId) continue;
      if (!seenSpeakers.has(v.speakerName)) {
        seenSpeakers.add(v.speakerName);
        uniqueBySpeaker.push(v);
      }
    }
    const pool = uniqueBySpeaker.length > 0 ? uniqueBySpeaker : voices;

    const nextMap: Record<string, string> = {};
    characters.forEach((ch, idx) => {
      nextMap[ch.name] = pool[idx % pool.length].id;
    });
    setVoiceSettings((prev) => ({ ...prev, characterVoiceMap: nextMap }));
    setHasUnsavedChanges(true);
    setInfoMessage({ key: 'notice.autoAssigned', params: { count: characters.length } });
  };

  const handleRunTranslate = async (onlyMissing: boolean) => {
    if (!document) return;
    const sourceDocId = document.id;
    const targetLang = displaySettings.translationLang;
    setAiRunning(true);
    setErrorMessage(null);
    setInfoMessage(null);
    setAiProgress({
      task: 'translate',
      current: 0,
      total: document.lines.length,
      message: `${targetLang.toUpperCase()} への一括翻訳を開始しています...`,
    });

    try {
      const res = await window.aozoraApi.runTranslateDocument({
        document,
        targetLang,
        onlyMissing,
      });

      if (documentRef.current?.id !== sourceDocId) {
        return;
      }

      setDocument((prev) => {
        if (!prev || prev.id !== sourceDocId) return prev;
        return {
          ...prev,
          lines: prev.lines.map((line) => {
            const tr = res.translations[line.index];
            if (!tr) return line;
            return {
              ...line,
              translations: {
                ...(line.translations ?? {}),
                [targetLang]: tr,
              },
            };
          }),
        };
      });

      // 翻訳完了後に3段カードの翻訳表示を自動でONにする
      if (!displaySettings.showTranslation) {
        handleDisplaySettingsChange({ ...displaySettings, showTranslation: true });
      }
      if (res.translatedCount > 0) {
        setHasUnsavedChanges(true);
      }

      if (res.partialError) {
        setErrorMessage({
          key: 'notice.translatePartialError',
          params: { count: res.translatedCount, error: res.partialError },
        });
      } else {
        setInfoMessage(
          res.cancelled
            ? { key: 'notice.translateCancelled', params: { count: res.translatedCount } }
            : {
                key: 'notice.translateDone',
                params: { count: res.translatedCount, lang: targetLang.toUpperCase() },
              },
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : { key: 'notice.loadFailed' });
    } finally {
      setAiRunning(false);
      setAiProgress(null);
    }
  };

  const handleCancelAiTask = async () => {
    await window.aozoraApi.cancelAiTask();
  };

  const handleInstallAivisHubModel = async (input: string) => {
    setInstallingAivisModel(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const result = await window.aozoraApi.installAivisHubModel(
        input,
        engineUrlsRef.current.aivisspeech,
      );
      setInfoMessage(result.message);
      await refreshEngine('aivisspeech', engineUrlsRef.current.aivisspeech);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'AivisHubモデルのインストールに失敗しました。',
      );
    } finally {
      setInstallingAivisModel(false);
    }
  };

  const handleInstallAivisLocalModel = async () => {
    setInstallingAivisModel(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const result = await window.aozoraApi.installAivisLocalModel(
        engineUrlsRef.current.aivisspeech,
      );
      if (result) {
        setInfoMessage(result.message);
        await refreshEngine('aivisspeech', engineUrlsRef.current.aivisspeech);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ローカルAIVMモデルのインストールに失敗しました。',
      );
    } finally {
      setInstallingAivisModel(false);
    }
  };

  const resetForNewDocument = (doc: AozoraDocument, markUnsaved = false) => {
    clearAudioCache();
    setDocument(doc);
    const savedBm = loadBookmarkForDoc(doc.id);
    setBookmarkIndex(savedBm !== null && savedBm < doc.lines.length ? savedBm : null);
    setCharacters([]);
    setDictionary([]);
    setVoiceSettings((prev) => ({ ...prev, characterVoiceMap: {} }));
    setHasUnsavedChanges(markUnsaved);
  };

  const guardUnsaved = (action: () => Promise<void> | void) => {
    if (hasUnsavedChanges && documentRef.current) {
      setPendingAction(() => action);
      return;
    }
    void action();
  };

  const handleLoadUrl = (url: string) => {
    guardUnsaved(async () => {
      stopPlayback();
      setLoadingDoc(true);
      setErrorMessage(null);
      try {
        const doc = await window.aozoraApi.loadFromUrl(url);
        resetForNewDocument(doc, false);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'URLの読み込みに失敗しました。');
      } finally {
        setLoadingDoc(false);
      }
    });
  };

  const handleLoadLocalFile = () => {
    guardUnsaved(async () => {
      stopPlayback();
      setLoadingDoc(true);
      setErrorMessage(null);
      try {
        const doc = await window.aozoraApi.loadLocalFile();
        if (doc) resetForNewDocument(doc, false);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました。');
      } finally {
        setLoadingDoc(false);
      }
    });
  };

  const handleLoadDemo = () => {
    guardUnsaved(async () => {
      stopPlayback();
      setLoadingDoc(true);
      setErrorMessage(null);
      try {
        const doc = await window.aozoraApi.loadBuiltInDemo();
        resetForNewDocument(doc, false);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'デモの読み込みに失敗しました。');
      } finally {
        setLoadingDoc(false);
      }
    });
  };

  const handleOpenLibraryBook = (id: string) => {
    if (id === document?.id && !hasUnsavedChanges) return;
    guardUnsaved(async () => {
      stopPlayback();
      setLoadingDoc(true);
      setErrorMessage(null);
      try {
        const project = await window.aozoraApi.loadLibraryBook(id);
        clearAudioCache();
        setDocument(project.document);
        const rawBm =
          typeof project.lastLineIndex === 'number'
            ? project.lastLineIndex
            : loadBookmarkForDoc(project.document.id);
        setBookmarkIndex(
          rawBm !== null && rawBm >= 0 && rawBm < project.document.lines.length ? rawBm : null,
        );
        setCharacters(project.characters ?? []);
        setDictionary(project.dictionary ?? []);
        setVoiceSettings((prev) => ({
          ...prev,
          engine: project.engine ?? prev.engine,
          voiceId: project.voiceId ?? prev.voiceId,
          dialogueVoiceId: project.dialogueVoiceId ?? null,
          characterVoiceMap: project.characterVoiceMap ?? {},
        }));
        setHasUnsavedChanges(false);
        setInfoMessage({
          key: 'notice.openedLibrary',
          params: { title: project.document.title },
        });
        if (project.engine && project.engine !== voiceSettingsRef.current.engine) {
          void refreshEngine(project.engine, engineUrlsRef.current[project.engine]);
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : { key: 'notice.loadFailed' });
      } finally {
        setLoadingDoc(false);
      }
    });
  };

  const handleDeleteLibraryBook = async (id: string) => {
    const target = libraryBooks.find((b) => b.id === id);
    if (
      !window.confirm(
        t('notice.confirmDeleteLibrary', { title: target?.title ?? 'this book' }),
      )
    ) {
      return;
    }
    try {
      await window.aozoraApi.deleteLibraryBook(id);
      await refreshLibrary();
      setInfoMessage({ key: 'notice.deletedLibrary' });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : { key: 'notice.deleteFailed' });
    }
  };

  const handleUpdateLineReading = (lineId: string, customReading: string | undefined) => {
    setDocument((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        lines: prev.lines.map((line) =>
          line.id === lineId ? { ...line, customReadingText: customReading } : line,
        ),
      };
    });
    setHasUnsavedChanges(true);
  };

  const handleUpdateLineTranslation = (lineId: string, lang: string, text: string) => {
    setDocument((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        lines: prev.lines.map((line) => {
          if (line.id !== lineId) return line;
          const nextTranslations = { ...(line.translations ?? {}) };
          if (text) {
            nextTranslations[lang] = text;
          } else {
            delete nextTranslations[lang];
          }
          return { ...line, translations: nextTranslations };
        }),
      };
    });
    setHasUnsavedChanges(true);
  };

  const handleUpdateLineCharacter = (lineId: string, character: string) => {
    setDocument((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        lines: prev.lines.map((line) => (line.id === lineId ? { ...line, character } : line)),
      };
    });
    setHasUnsavedChanges(true);
  };

  const handleAddDictionary = (surface: string, reading: string) => {
    setDictionary((prev) => [
      ...prev,
      { id: `dict-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, surface, reading },
    ]);
    setHasUnsavedChanges(true);
  };

  const handleRemoveDictionary = (id: string) => {
    setDictionary((prev) => prev.filter((item) => item.id !== id));
    setHasUnsavedChanges(true);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {errorMessage && (
        <div className="flex items-center justify-between gap-3 border-b border-rose-500/30 bg-rose-950/70 px-4 py-2 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{renderNotice(errorMessage)}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="rounded p-0.5 text-rose-300 hover:bg-rose-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {updateInfo && (
        <div className="flex items-center justify-between gap-3 border-b border-indigo-500/40 bg-indigo-950/80 px-4 py-2 text-xs text-indigo-100">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 shrink-0 text-indigo-400" />
            <span>
              {(MENU_MESSAGES[locale] ?? MENU_MESSAGES.ja).updateAvailableMsg
                .replace('{latest}', updateInfo.latestVersion)
                .replace('{current}', updateInfo.currentVersion)}
            </span>
            <button
              type="button"
              onClick={() => void window.aozoraApi.openExternalUrl(updateInfo.releaseUrl)}
              className="ml-2 rounded-md bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500"
            >
              {(MENU_MESSAGES[locale] ?? MENU_MESSAGES.ja).updateOpenDownload}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setUpdateInfo(null)}
            className="rounded p-0.5 text-indigo-300 hover:bg-indigo-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {infoMessage && (
        <div className="flex items-center justify-between gap-3 border-b border-emerald-500/30 bg-emerald-950/70 px-4 py-2 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{renderNotice(infoMessage)}</span>
          </div>
          <button
            type="button"
            onClick={() => setInfoMessage(null)}
            className="rounded p-0.5 text-emerald-300 hover:bg-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!displaySettings.sidebarCollapsed && (
          <Sidebar
            engineUrls={engineUrls}
            onEngineUrlChange={handleEngineUrlChange}
            engineStatus={engineStatus}
            voices={voices}
            onRefreshEngine={() => void refreshEngine()}
            checkingEngine={checkingEngine}
            voiceSettings={voiceSettings}
            onVoiceSettingsChange={setVoiceSettings}
            onSelectEngine={handleSelectEngine}
            dictionary={dictionary}
            onAddDictionary={handleAddDictionary}
            onRemoveDictionary={handleRemoveDictionary}
            onLoadUrl={handleLoadUrl}
            onLoadLocalFile={handleLoadLocalFile}
            onLoadDemo={handleLoadDemo}
            loadingDoc={loadingDoc}
            onInstallAivisHubModel={handleInstallAivisHubModel}
            onInstallAivisLocalModel={handleInstallAivisLocalModel}
            installingAivisModel={installingAivisModel}
            onOpenExternalUrl={(url) => void window.aozoraApi.openExternalUrl(url)}
            aiSettings={aiSettings}
            onSaveAiSettings={handleSaveAiSettings}
            characters={characters}
            onAssignCharacterVoice={handleAssignCharacterVoice}
            onAutoAssignVoices={handleAutoAssignVoices}
            onRunAutoCast={handleRunAutoCast}
            translationLang={displaySettings.translationLang}
            onTranslationLangChange={(lang) =>
              handleDisplaySettingsChange({ ...displaySettings, translationLang: lang })
            }
            onRunTranslate={handleRunTranslate}
            aiRunning={aiRunning}
            aiProgress={aiProgress}
            onCancelAiTask={handleCancelAiTask}
            hasDocument={document !== null}
            libraryBooks={libraryBooks}
            currentDocumentId={document?.id}
            onOpenLibraryBook={handleOpenLibraryBook}
            onDeleteLibraryBook={(id) => void handleDeleteLibraryBook(id)}
            onOpenAozoraBrowser={() => setBrowserModalOpen(true)}
            showSamples={displaySettings.showSamples ?? true}
          />
        )}

        <ScriptEditor
          document={document}
          dictionary={dictionary}
          displaySettings={displaySettings}
          onDisplaySettingsChange={handleDisplaySettingsChange}
          characters={characters}
          speechSource={speechSource}
          onSpeechSourceChange={setSpeechSource}
          playingIndex={playingIndex}
          bookmarkIndex={bookmarkIndex}
          synthesizingIndex={synthesizingIndex}
          isContinuousPlaying={isContinuousPlaying}
          isPaused={isPaused}
          repeatSingleLine={repeatSingleLine}
          onToggleRepeatSingleLine={() => setRepeatSingleLine((prev) => !prev)}
          onPlaySingleLine={handlePlaySingleLine}
          onStartContinuous={handleStartContinuous}
          onTogglePause={handleTogglePause}
          onStop={stopPlayback}
          onUpdateLineReading={handleUpdateLineReading}
          onUpdateLineTranslation={handleUpdateLineTranslation}
          onUpdateLineCharacter={handleUpdateLineCharacter}
          onOpenExportModal={() => setExportModalOpen(true)}
          hasUnsavedChanges={hasUnsavedChanges}
          savingLibrary={savingLibrary}
          onSaveToLibrary={() => void saveCurrentToLibrary()}
          onOpenHelp={() => setHelpModalOpen(true)}
        />
      </div>

      <AozoraBrowserModal
        open={browserModalOpen}
        onClose={() => setBrowserModalOpen(false)}
        onSelectUrl={handleLoadUrl}
      />

      <HelpModal
        open={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        onOpenExternalUrl={(url) => void window.aozoraApi.openExternalUrl(url)}
      />

      <UnsavedConfirmModal
        open={pendingAction !== null}
        documentTitle={document?.title ?? '現在の作品'}
        saving={savingLibrary}
        onSaveAndContinue={() => {
          void (async () => {
            const action = pendingAction;
            const ok = await saveCurrentToLibrary();
            if (ok) {
              setPendingAction(null);
              if (action) await action();
            }
          })();
        }}
        onDiscardAndContinue={() => {
          const action = pendingAction;
          setPendingAction(null);
          setHasUnsavedChanges(false);
          if (action) void action();
        }}
        onCancel={() => setPendingAction(null)}
      />

      {document && (
        <ExportModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          document={document}
          voiceSettings={voiceSettings}
          engineBaseUrl={engineUrls[voiceSettings.engine]}
          voices={voices}
          dictionary={dictionary}
          translationLang={displaySettings.translationLang}
          displaySettings={displaySettings}
        />
      )}
    </div>
  );
}
