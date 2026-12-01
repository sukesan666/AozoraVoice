import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, shell, type MenuItemConstructorOptions } from 'electron';
import { parseAozoraPlainText } from '../src/shared/aozoraParser';
import { isUiLocale, MENU_MESSAGES, type UiLocale } from '../src/shared/locales';
import { BUILTIN_DEMO_TEXT } from '../src/shared/samples';
import type {
  AozoraBrowseAuthorsQuery,
  AozoraBrowseWorksQuery,
  AozoraDocument,
  AozoraSearchQuery,
  AozoraWorksByAuthorQuery,
  ExportAudiobookRequest,
  ExportBookRequest,
  SaveAiSettingsRequest,
  SavedBookProject,
  SynthesizeRequest,
  ThemeId,
  TranslateDocumentRequest,
  TtsEngineId,
} from '../src/shared/types';
import {
  cancelActiveAiTask,
  checkLocalAiServer,
  runAutoCast,
  runTranslateDocument,
} from './services/aiService';
import {
  browseAozoraAuthors,
  browseAozoraWorks,
  getAozoraWorksByAuthor,
  getCatalogStatus,
  searchAozoraCatalog,
  syncAozoraCatalog,
} from './services/aozoraCatalogService';
import { loadAozoraFromUrl, loadLocalAozoraFile } from './services/aozoraLoader';
import { cancelCurrentExport, exportAudiobook } from './services/audiobookExporter';
import { exportBookFile } from './services/bookExporter';
import { listSystemFonts } from './services/fontService';
import {
  deleteLibraryBook,
  listLibraryBooks,
  loadLibraryBook,
  saveLibraryBook,
} from './services/libraryService';
import { analyzeMorphemesBatch, clearMorphemeCache } from './services/morphemeService';
import {
  cancelSudachiDownload,
  downloadSudachiFullDictionary,
  getSudachiStatus,
  initSudachiPaths,
  shutdownSudachi,
} from './services/sudachiService';
import {
  getPublicAiSettings,
  getResolvedAiSecrets,
  saveAiSettings,
} from './services/settingsStore';
import {
  checkTtsEngine,
  getTtsVoices,
  installAivisHubModelByInput,
  installAivisLocalModelFile,
  synthesizeSpeech,
} from './services/ttsService';
import { checkForAppUpdate } from './services/updateService';

const isDev = !app.isPackaged;
const MIN_ZOOM_PERCENT = 50;
const MAX_ZOOM_PERCENT = 200;
const ZOOM_STEP_PERCENT = 10;
const ZOOM_PRESETS = Array.from(
  { length: (MAX_ZOOM_PERCENT - MIN_ZOOM_PERCENT) / ZOOM_STEP_PERCENT + 1 },
  (_, i) => MIN_ZOOM_PERCENT + i * ZOOM_STEP_PERCENT,
);

let mainWindow: BrowserWindow | null = null;
let hasUnsavedChanges = false;
let unsavedDocTitle = '';
let isForceClosing = false;
let currentZoomPercent = 100;
let currentLocale: UiLocale = 'ja';
let showSamples = true;
let currentTheme: ThemeId = 'default';

function isThemeId(value: unknown): value is ThemeId {
  return value === 'default' || value === 'black' || value === 'pink';
}

function getUiPrefsPath(): string {
  return path.join(app.getPath('userData'), 'ui-prefs.json');
}

function loadSavedZoomPercent(): number {
  try {
    const raw = fs.readFileSync(getUiPrefsPath(), 'utf8');
    const parsed = JSON.parse(raw) as { zoomPercent?: unknown };
    if (typeof parsed.zoomPercent === 'number' && Number.isFinite(parsed.zoomPercent)) {
      const snapped = Math.round(parsed.zoomPercent / ZOOM_STEP_PERCENT) * ZOOM_STEP_PERCENT;
      return Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, snapped));
    }
  } catch {
    // 初回起動時はデフォルト 100%
  }
  return 100;
}

function saveZoomPercent(zoomPercent: number) {
  try {
    fs.writeFileSync(getUiPrefsPath(), JSON.stringify({ zoomPercent }, null, 2), 'utf8');
  } catch {
    // 保存失敗は無視
  }
}

function applyZoomPercent(nextPercent: number) {
  const snapped = Math.round(nextPercent / ZOOM_STEP_PERCENT) * ZOOM_STEP_PERCENT;
  currentZoomPercent = Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, snapped));
  saveZoomPercent(currentZoomPercent);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.setZoomFactor(currentZoomPercent / 100);
  }
  setupApplicationMenu();
}

function createWindow() {
  const iconPath = path.join(__dirname, '../build/icon.png');
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#020617',
    title: 'AozoraVoice — 青空文庫 オーディオブックスタジオ',
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    void mainWindow.loadURL('http://localhost:5173');
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // リロード時も現在の拡大倍率を維持＆起動時バックグラウンドで最新リリースを確認
  let checkedUpdateOnStartup = false;
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.setZoomFactor(currentZoomPercent / 100);
    if (!checkedUpdateOnStartup) {
      checkedUpdateOnStartup = true;
      setTimeout(() => {
        void checkForAppUpdate(app.getVersion())
          .then((info) => {
            if (info.hasUpdate && mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('app:updateAvailable', info);
            }
          })
          .catch(() => {
            // オフラインや一時エラーは静かに無視
          });
      }, 3000);
    }
  });

  // キーボードショートカットによる 10% 刻み拡大・縮小（50%〜200%、日本語キーボードの + / ; にも対応）
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) {
      return;
    }
    if (
      input.key === '+' ||
      input.key === '=' ||
      input.code === 'NumpadAdd' ||
      (input.code === 'Semicolon' && input.shift)
    ) {
      event.preventDefault();
      applyZoomPercent(currentZoomPercent + ZOOM_STEP_PERCENT);
    } else if (input.key === '-' || input.code === 'NumpadSubtract') {
      event.preventDefault();
      applyZoomPercent(currentZoomPercent - ZOOM_STEP_PERCENT);
    } else if (input.key === '0' || input.code === 'Numpad0') {
      event.preventDefault();
      applyZoomPercent(100);
    }
  });

  // 入力欄・テキスト選択時の右クリックコンテキストメニュー
  mainWindow.webContents.on('context-menu', (_event, params) => {
    const m = MENU_MESSAGES[currentLocale] ?? MENU_MESSAGES.ja;
    const template: MenuItemConstructorOptions[] = [];

    if (params.isEditable) {
      template.push(
        { label: m.undo, role: 'undo', enabled: params.editFlags.canUndo },
        { label: m.redo, role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { label: m.cut, role: 'cut', enabled: params.editFlags.canCut },
        { label: m.copy, role: 'copy', enabled: params.editFlags.canCopy },
        { label: m.paste, role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: m.selectAll, role: 'selectAll', enabled: params.editFlags.canSelectAll },
      );
    } else if (params.selectionText.trim().length > 0) {
      template.push({ label: m.copy, role: 'copy', enabled: params.editFlags.canCopy });
    }

    if (template.length > 0 && mainWindow) {
      const menu = Menu.buildFromTemplate(template);
      menu.popup({ window: mainWindow });
    }
  });

  mainWindow.on('close', (e) => {
    if (isForceClosing || !hasUnsavedChanges || !mainWindow) {
      return;
    }
    e.preventDefault();
    const win = mainWindow;
    const m = MENU_MESSAGES[currentLocale] ?? MENU_MESSAGES.ja;
    const titleLabel = unsavedDocTitle ? `「${unsavedDocTitle}」` : m.unsavedCurrentWork;

    void dialog
      .showMessageBox(win, {
        type: 'warning',
        title: m.unsavedTitle,
        message: m.unsavedMessage.replace('{title}', titleLabel),
        buttons: [m.unsavedSaveQuit, m.unsavedDiscardQuit, m.unsavedCancel],
        defaultId: 0,
        cancelId: 2,
      })
      .then((res) => {
        if (res.response === 0) {
          win.webContents.send('app:requestSaveBeforeClose');
        } else if (res.response === 1) {
          isForceClosing = true;
          win.close();
        }
      });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers() {
  const getUserData = () => app.getPath('userData');
  const getCatalogCacheDir = () => path.join(getUserData(), 'catalog');

  const getTtsAuth = async () => {
    const secrets = await getResolvedAiSecrets(getUserData());
    return { openaiApiKey: secrets.openaiApiKey };
  };

  ipcMain.handle('aozora:loadUrl', async (_event, url: string) => {
    return loadAozoraFromUrl(url);
  });

  ipcMain.handle('aozora:loadLocalFile', async () => {
    const result = await dialog.showOpenDialog({
      title: '青空文庫テキスト / HTML / ZIP を選択',
      properties: ['openFile'],
      filters: [
        { name: 'テキスト・青空文庫ファイル', extensions: ['txt', 'html', 'htm', 'xhtml', 'zip'] },
        { name: 'すべてのファイル', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return loadLocalAozoraFile(result.filePaths[0]);
  });

  ipcMain.handle('aozora:loadDemo', async () => {
    return parseAozoraPlainText(BUILTIN_DEMO_TEXT, { sourceType: 'sample' });
  });

  ipcMain.handle('aozora:catalogStatus', async () => {
    return getCatalogStatus(getCatalogCacheDir());
  });

  ipcMain.handle('aozora:syncCatalog', async (_event, forceRefresh?: boolean) => {
    return syncAozoraCatalog(getCatalogCacheDir(), Boolean(forceRefresh));
  });

  ipcMain.handle('aozora:searchCatalog', async (_event, query: AozoraSearchQuery) => {
    return searchAozoraCatalog(getCatalogCacheDir(), query);
  });

  ipcMain.handle('aozora:browseAuthors', async (_event, query: AozoraBrowseAuthorsQuery) => {
    return browseAozoraAuthors(getCatalogCacheDir(), query);
  });

  ipcMain.handle('aozora:worksByAuthor', async (_event, query: AozoraWorksByAuthorQuery) => {
    return getAozoraWorksByAuthor(getCatalogCacheDir(), query);
  });

  ipcMain.handle('aozora:browseWorks', async (_event, query: AozoraBrowseWorksQuery) => {
    return browseAozoraWorks(getCatalogCacheDir(), query);
  });

  ipcMain.handle('tts:check', async (_event, engine: TtsEngineId, baseUrl?: string) => {
    return checkTtsEngine(engine, baseUrl, await getTtsAuth());
  });

  ipcMain.handle('tts:voices', async (_event, engine: TtsEngineId, baseUrl?: string) => {
    return getTtsVoices(engine, baseUrl, await getTtsAuth());
  });

  ipcMain.handle('tts:synthesize', async (_event, req: SynthesizeRequest) => {
    return synthesizeSpeech(req, await getTtsAuth());
  });

  ipcMain.handle('aivis:installHubModel', async (_event, input: string, baseUrl?: string) => {
    return installAivisHubModelByInput(input, baseUrl);
  });

  ipcMain.handle('aivis:installLocalModel', async (_event, baseUrl?: string) => {
    const result = await dialog.showOpenDialog({
      title: 'AivisSpeech モデルファイル (.aivmx / .aivm) を選択',
      properties: ['openFile'],
      filters: [
        { name: 'AIVM音声モデル', extensions: ['aivmx', 'aivm'] },
        { name: 'すべてのファイル', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return installAivisLocalModelFile(result.filePaths[0], baseUrl);
  });

  // Phase 3 & 4: AI設定・自動キャスティング・高精度翻訳
  ipcMain.handle('ai:getSettings', async () => {
    return getPublicAiSettings(getUserData());
  });

  ipcMain.handle('ai:saveSettings', async (_event, req: SaveAiSettingsRequest) => {
    return saveAiSettings(getUserData(), req);
  });

  ipcMain.handle(
    'ai:checkLocal',
    async (_event, baseUrl?: string, apiKeyOverride?: string) => {
      const secrets = await getResolvedAiSecrets(getUserData());
      const targetUrl = baseUrl?.trim() || secrets.localBaseUrl;
      const key = apiKeyOverride !== undefined ? apiKeyOverride : secrets.localApiKey;
      return checkLocalAiServer(targetUrl, key);
    },
  );

  ipcMain.handle('ai:autoCast', async (event, doc: AozoraDocument) => {
    const secrets = await getResolvedAiSecrets(getUserData());
    return runAutoCast(doc, secrets, (progress) => {
      event.sender.send('ai:progress', progress);
    });
  });

  ipcMain.handle('ai:translate', async (event, req: TranslateDocumentRequest) => {
    const secrets = await getResolvedAiSecrets(getUserData());
    return runTranslateDocument(req, secrets, (progress) => {
      event.sender.send('ai:progress', progress);
    });
  });

  ipcMain.handle('ai:cancel', async () => {
    cancelActiveAiTask();
  });

  // Phase 2: オーディオブック＆字幕書き出し
  ipcMain.handle('export:selectDir', async () => {
    const result = await dialog.showOpenDialog({
      title: 'オーディオブックの書き出し先フォルダを選択',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  });

  ipcMain.handle('export:start', async (event, req: ExportAudiobookRequest) => {
    const audioCacheDir = path.join(getUserData(), 'audio-cache');
    return exportAudiobook(
      req,
      audioCacheDir,
      (progress) => {
        event.sender.send('export:progress', progress);
      },
      await getTtsAuth(),
    );
  });

  ipcMain.handle('export:cancel', async () => {
    cancelCurrentExport();
  });

  ipcMain.handle('export:book', async (_event, req: ExportBookRequest) => {
    return exportBookFile(req);
  });

  ipcMain.handle('app:openFolder', async (_event, folderPath: string) => {
    await shell.openPath(folderPath);
  });

  ipcMain.handle('app:openExternal', async (_event, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('app:checkUpdates', async () => {
    return checkForAppUpdate(app.getVersion());
  });

  ipcMain.handle('app:listSystemFonts', async () => {
    return listSystemFonts();
  });

  // マイライブラリ（保存・一覧・読込・削除）
  const getLibraryDir = () => path.join(getUserData(), 'library');

  ipcMain.handle('library:list', async () => {
    return listLibraryBooks(getLibraryDir(), getCatalogCacheDir());
  });

  ipcMain.handle('library:save', async (_event, project: SavedBookProject) => {
    return saveLibraryBook(getLibraryDir(), project, getCatalogCacheDir());
  });

  ipcMain.handle('library:load', async (_event, id: string) => {
    return loadLibraryBook(getLibraryDir(), id);
  });

  ipcMain.handle('library:delete', async (_event, id: string) => {
    await deleteLibraryBook(getLibraryDir(), id);
  });

  ipcMain.handle('morpheme:analyzeBatch', async (_event, texts: string[]) => {
    return analyzeMorphemesBatch(texts);
  });

  ipcMain.handle('sudachi:status', async () => {
    return getSudachiStatus();
  });

  ipcMain.handle('sudachi:downloadFull', async (event) => {
    const status = await downloadSudachiFullDictionary(getUserData(), (progress) => {
      event.sender.send('sudachi:progress', progress);
    });
    clearMorphemeCache();
    return status;
  });

  ipcMain.handle('sudachi:cancelDownload', async () => {
    cancelSudachiDownload();
  });

  ipcMain.on('app:unsavedState', (_event, payload: { hasUnsaved: boolean; title?: string }) => {
    hasUnsavedChanges = Boolean(payload?.hasUnsaved);
    unsavedDocTitle = payload?.title ?? '';
  });

  ipcMain.on('app:saveBeforeCloseDone', (_event, success: boolean) => {
    if (success && mainWindow) {
      isForceClosing = true;
      mainWindow.close();
    }
  });

  ipcMain.on('app:setUiLocale', (_event, nextLocale: unknown) => {
    if (isUiLocale(nextLocale) && nextLocale !== currentLocale) {
      currentLocale = nextLocale;
      setupApplicationMenu();
    }
  });

  ipcMain.on('app:setShowSamples', (_event, show: unknown) => {
    const next = Boolean(show);
    if (next !== showSamples) {
      showSamples = next;
      setupApplicationMenu();
    }
  });

  ipcMain.on('app:setTheme', (_event, theme: unknown) => {
    if (isThemeId(theme) && theme !== currentTheme) {
      currentTheme = theme;
      setupApplicationMenu();
    }
  });
}

function setupApplicationMenu() {
  const isMac = process.platform === 'darwin';
  const m = MENU_MESSAGES[currentLocale] ?? MENU_MESSAGES.ja;
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: m.file,
      submenu: [isMac ? { label: m.closeWindow, role: 'close' } : { label: m.quit, role: 'quit' }],
    },
    {
      label: m.edit,
      submenu: [
        { label: m.undo, role: 'undo' },
        { label: m.redo, role: 'redo' },
        { type: 'separator' },
        { label: m.cut, role: 'cut' },
        { label: m.copy, role: 'copy' },
        { label: m.paste, role: 'paste' },
        { type: 'separator' },
        { label: m.selectAll, role: 'selectAll' },
      ],
    },
    {
      label: m.view,
      submenu: [
        { label: m.reload, role: 'reload' },
        ...(isDev ? [{ label: m.devTools, role: 'toggleDevTools' as const }] : []),
        { type: 'separator' },
        {
          label: m.zoomIn,
          accelerator: 'CommandOrControl+Plus',
          registerAccelerator: false,
          enabled: currentZoomPercent < MAX_ZOOM_PERCENT,
          click: () => applyZoomPercent(currentZoomPercent + ZOOM_STEP_PERCENT),
        },
        {
          label: m.zoomOut,
          accelerator: 'CommandOrControl+-',
          registerAccelerator: false,
          enabled: currentZoomPercent > MIN_ZOOM_PERCENT,
          click: () => applyZoomPercent(currentZoomPercent - ZOOM_STEP_PERCENT),
        },
        {
          label: m.actualSize,
          accelerator: 'CommandOrControl+0',
          registerAccelerator: false,
          enabled: currentZoomPercent !== 100,
          click: () => applyZoomPercent(100),
        },
        {
          label: m.zoomLevel.replace('{pct}', String(currentZoomPercent)),
          submenu: ZOOM_PRESETS.map((pct) => ({
            label: `${pct}%${pct === 100 ? m.zoomDefaultSuffix : ''}`,
            type: 'radio' as const,
            checked: currentZoomPercent === pct,
            click: () => applyZoomPercent(pct),
          })),
        },
        { type: 'separator' },
        {
          label: m.showSamples,
          type: 'checkbox',
          checked: showSamples,
          click: (menuItem) => {
            showSamples = menuItem.checked;
            mainWindow?.webContents.send('app:toggleShowSamples', showSamples);
          },
        },
        {
          label: m.theme,
          submenu: [
            {
              label: m.themeDefault,
              type: 'radio',
              checked: currentTheme === 'default',
              click: () => {
                currentTheme = 'default';
                mainWindow?.webContents.send('app:changeTheme', 'default');
                setupApplicationMenu();
              },
            },
            {
              label: m.themeBlack,
              type: 'radio',
              checked: currentTheme === 'black',
              click: () => {
                currentTheme = 'black';
                mainWindow?.webContents.send('app:changeTheme', 'black');
                setupApplicationMenu();
              },
            },
            {
              label: m.themePink,
              type: 'radio',
              checked: currentTheme === 'pink',
              click: () => {
                currentTheme = 'pink';
                mainWindow?.webContents.send('app:changeTheme', 'pink');
                setupApplicationMenu();
              },
            },
          ],
        },
        { type: 'separator' },
        { label: m.fullscreen, role: 'togglefullscreen' },
      ],
    },
    {
      label: m.window,
      submenu: [
        { label: m.minimize, role: 'minimize' },
        { label: m.close, role: 'close' },
      ],
    },
    {
      label: m.help,
      submenu: [
        {
          label: m.aboutAozora,
          click: () => {
            void shell.openExternal('https://www.aozora.gr.jp/');
          },
        },
        {
          label: m.donateAozora,
          click: () => {
            void shell.openExternal('https://honnomirai.net/');
          },
        },
        { type: 'separator' },
        {
          label: m.aozoraGuidelines,
          click: () => {
            void shell.openExternal('https://www.aozora.gr.jp/guide/kijyunn.html');
          },
        },
        { type: 'separator' },
        {
          label: m.checkUpdates,
          click: () => {
            void (async () => {
              const win = mainWindow;
              const loc = MENU_MESSAGES[currentLocale] ?? MENU_MESSAGES.ja;
              try {
                const info = await checkForAppUpdate(app.getVersion());
                if (info.hasUpdate) {
                  const res = await dialog.showMessageBox(win ?? BrowserWindow.getFocusedWindow()!, {
                    type: 'info',
                    title: loc.updateAvailableTitle,
                    message: loc.updateAvailableMsg
                      .replace('{latest}', info.latestVersion)
                      .replace('{current}', info.currentVersion),
                    buttons: [loc.updateOpenDownload, loc.updateLater],
                    defaultId: 0,
                    cancelId: 1,
                  });
                  if (res.response === 0) {
                    await shell.openExternal(info.releaseUrl);
                  }
                } else {
                  await dialog.showMessageBox(win ?? BrowserWindow.getFocusedWindow()!, {
                    type: 'info',
                    title: loc.updateUpToDateTitle,
                    message: loc.updateUpToDateMsg.replace('{current}', info.currentVersion),
                    buttons: ['OK'],
                  });
                }
              } catch {
                await dialog.showMessageBox(win ?? BrowserWindow.getFocusedWindow()!, {
                  type: 'warning',
                  title: loc.checkUpdates,
                  message: loc.updateCheckFailed,
                  buttons: ['OK'],
                });
              }
            })();
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  initSudachiPaths(app.getPath('userData'), app.isPackaged ? process.resourcesPath : undefined);
  currentZoomPercent = loadSavedZoomPercent();
  setupApplicationMenu();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  shutdownSudachi();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
