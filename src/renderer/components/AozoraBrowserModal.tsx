import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Library,
  Loader2,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import type {
  AozoraAuthorSummary,
  AozoraCatalogItem,
  AozoraCatalogStatus,
} from '@shared/types';
import { useI18n } from '../i18n';

interface AozoraBrowserModalProps {
  open: boolean;
  onClose: () => void;
  onSelectUrl: (url: string) => void;
  /** 作品の読み込み中は選択を受け付けない（読み込みの競合防止） */
  loadingDoc?: boolean;
}

const KANA_GROUPS: Array<{ rowLabel: string; chars: string[] }> = [
  { rowLabel: 'あ行', chars: ['あ', 'い', 'う', 'え', 'お'] },
  { rowLabel: 'か行', chars: ['か', 'き', 'く', 'け', 'こ'] },
  { rowLabel: 'さ行', chars: ['さ', 'し', 'す', 'せ', 'そ'] },
  { rowLabel: 'た行', chars: ['た', 'ち', 'つ', 'て', 'と'] },
  { rowLabel: 'な行', chars: ['な', 'に', 'ぬ', 'ね', 'の'] },
  { rowLabel: 'は行', chars: ['は', 'ひ', 'ふ', 'へ', 'ほ'] },
  { rowLabel: 'ま行', chars: ['ま', 'み', 'む', 'め', 'も'] },
  { rowLabel: 'や行', chars: ['や', 'ゆ', 'よ'] },
  { rowLabel: 'ら行', chars: ['ら', 'り', 'る', 'れ', 'ろ'] },
  { rowLabel: 'わ行', chars: ['わ', 'を', 'ん', 'その他'] },
];

const KANA_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n', その他: 'Other',
};

const PAGE_SIZE = 80;

export const AozoraBrowserModal: React.FC<AozoraBrowserModalProps> = ({
  open,
  onClose,
  onSelectUrl,
  loadingDoc = false,
}) => {
  const { locale, t } = useI18n();
  const showRomaji = locale !== 'ja';
  const [mode, setMode] = useState<'authors' | 'works'>('authors');
  const [selectedInitial, setSelectedInitial] = useState<string>('た'); // 太宰治など定番が見やすい初期値
  const [keyword, setKeyword] = useState('');
  // 実際に検索に使う語（入力のたびではなく「検索」ボタン／Enter で確定したときだけ変わる）
  const [submittedKeyword, setSubmittedKeyword] = useState('');
  // 古い検索結果が後から届いて新しい結果を上書きしないための通し番号
  const listRequestSeqRef = useRef(0);
  const authorWorksRequestSeqRef = useRef(0);
  const [onlyModernKana, setOnlyModernKana] = useState(true);
  const [onlyPublicDomain, setOnlyPublicDomain] = useState(true);

  const [catalogStatus, setCatalogStatus] = useState<AozoraCatalogStatus>({
    loaded: false,
    totalWorks: 0,
  });
  const [syncing, setSyncing] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingWorks, setLoadingWorks] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 作家別モード用
  const [authors, setAuthors] = useState<AozoraAuthorSummary[]>([]);
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(null);
  const [authorWorks, setAuthorWorks] = useState<AozoraCatalogItem[]>([]);

  // 作品別モード用
  const [works, setWorks] = useState<AozoraCatalogItem[]>([]);
  const [worksTotal, setWorksTotal] = useState(0);

  const refreshStatus = useCallback(async () => {
    try {
      const s = await window.aozoraApi.getAozoraCatalogStatus();
      setCatalogStatus(s);
    } catch {
      // 無視
    }
  }, []);

  const fetchAuthors = useCallback(async () => {
    const seq = ++listRequestSeqRef.current;
    setLoadingList(true);
    setError(null);
    try {
      const list = await window.aozoraApi.browseAozoraAuthors({
        initial: submittedKeyword ? 'すべて' : selectedInitial,
        keyword: submittedKeyword || undefined,
        onlyModernKana,
        onlyPublicDomain,
      });
      if (seq !== listRequestSeqRef.current) return;
      setAuthors(list);
      await refreshStatus();
      // 選択中の作家が新しい一覧に無ければ先頭を自動選択
      if (list.length > 0) {
        setSelectedAuthor((prev) =>
          prev && list.some((a) => a.author === prev) ? prev : list[0].author,
        );
      } else {
        setSelectedAuthor(null);
        setAuthorWorks([]);
      }
    } catch (err) {
      if (seq !== listRequestSeqRef.current) return;
      setError(err instanceof Error ? err.message : '作家一覧の取得に失敗しました。');
    } finally {
      if (seq === listRequestSeqRef.current) setLoadingList(false);
    }
  }, [submittedKeyword, onlyModernKana, onlyPublicDomain, refreshStatus, selectedInitial]);

  const fetchAuthorWorks = useCallback(
    async (authorName: string) => {
      const seq = ++authorWorksRequestSeqRef.current;
      setLoadingWorks(true);
      setError(null);
      try {
        const list = await window.aozoraApi.getAozoraWorksByAuthor({
          author: authorName,
          onlyModernKana,
          onlyPublicDomain,
        });
        if (seq !== authorWorksRequestSeqRef.current) return;
        setAuthorWorks(list);
      } catch (err) {
        if (seq !== authorWorksRequestSeqRef.current) return;
        setError(err instanceof Error ? err.message : '作品一覧の取得に失敗しました。');
      } finally {
        if (seq === authorWorksRequestSeqRef.current) setLoadingWorks(false);
      }
    },
    [onlyModernKana, onlyPublicDomain],
  );

  const fetchWorks = useCallback(
    async (offset = 0, append = false) => {
      const seq = ++listRequestSeqRef.current;
      setLoadingList(true);
      setError(null);
      try {
        const res = await window.aozoraApi.browseAozoraWorks({
          initial: submittedKeyword ? 'すべて' : selectedInitial,
          keyword: submittedKeyword || undefined,
          onlyModernKana,
          onlyPublicDomain,
          offset,
          limit: PAGE_SIZE,
        });
        if (seq !== listRequestSeqRef.current) return;
        setWorks((prev) => (append ? [...prev, ...res.items] : res.items));
        setWorksTotal(res.total);
        await refreshStatus();
      } catch (err) {
        if (seq !== listRequestSeqRef.current) return;
        setError(err instanceof Error ? err.message : '作品一覧の取得に失敗しました。');
      } finally {
        if (seq === listRequestSeqRef.current) setLoadingList(false);
      }
    },
    [submittedKeyword, onlyModernKana, onlyPublicDomain, refreshStatus, selectedInitial],
  );

  useEffect(() => {
    if (!open) return;
    if (mode === 'authors') {
      void fetchAuthors();
    } else {
      void fetchWorks(0, false);
    }
  }, [open, mode, fetchAuthors, fetchWorks]);

  useEffect(() => {
    if (!open || mode !== 'authors' || !selectedAuthor) return;
    void fetchAuthorWorks(selectedAuthor);
  }, [open, mode, selectedAuthor, fetchAuthorWorks]);

  if (!open) return null;

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setError(null);
    try {
      const s = await window.aozoraApi.syncAozoraCatalog(true);
      setCatalogStatus(s);
      if (mode === 'authors') {
        await fetchAuthors();
      } else {
        await fetchWorks(0, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'カタログの更新に失敗しました。');
    } finally {
      setSyncing(false);
    }
  };

  const handleKeywordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = keyword.trim();
    if (next !== submittedKeyword) {
      // 確定語が変わると上の useEffect が自動で取り直す
      setSubmittedKeyword(next);
      return;
    }
    if (mode === 'authors') {
      void fetchAuthors();
    } else {
      void fetchWorks(0, false);
    }
  };

  const pickBestUrl = (item: AozoraCatalogItem) => item.xhtmlUrl || item.textZipUrl || item.cardUrl;

  const handlePickWork = (item: AozoraCatalogItem) => {
    if (loadingDoc) return;
    onSelectUrl(pickBestUrl(item));
    onClose();
  };

  return (
    <div data-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* ヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
              <Library className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">{t('browser.title')}</h3>
              <p className="text-[11px] text-slate-400">
                {t('browser.subtitle')}
                {catalogStatus.loaded
                  ? ` (${t('catalog.worksCount', { count: catalogStatus.totalWorks.toLocaleString() })})`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* モード切替 */}
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('authors')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                  mode === 'authors'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                {t('browser.tabAuthors')}
              </button>
              <button
                type="button"
                onClick={() => setMode('works')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                  mode === 'works'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {t('browser.tabWorks')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleSyncCatalog()}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {t('browser.refresh')}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 50音インデックスバー＆検索・フィルタ */}
        <div className="space-y-2.5 border-b border-slate-800 bg-slate-950/60 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <form onSubmit={handleKeywordSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={
                  showRomaji
                    ? mode === 'authors'
                      ? 'Filter author (Kanji / Kana / Romaji, e.g. Dazai, Poe)'
                      : 'Filter title or author (Kanji / Kana / Romaji)'
                    : mode === 'authors'
                      ? '作家名で絞り込み（ひらがな・ローマ字可）'
                      : '作品名・作家名で絞り込み（ローマ字可）'
                }
                className="w-64 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Search className="h-3.5 w-3.5" />
                {t('browser.search')}
              </button>
              {keyword && (
                <button
                  type="button"
                  onClick={() => {
                    setKeyword('');
                    setSubmittedKeyword('');
                  }}
                  className="rounded-lg bg-slate-800 px-2 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                >
                  {t('browser.clear')}
                </button>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={onlyModernKana}
                  onChange={(e) => setOnlyModernKana(e.target.checked)}
                  className="accent-indigo-500"
                />
                {t('catalog.modernKanaOnly')}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={onlyPublicDomain}
                  onChange={(e) => setOnlyPublicDomain(e.target.checked)}
                  className="accent-indigo-500"
                />
                {t('catalog.publicDomainOnly')}
              </label>
            </div>
          </div>

          {/* 50音ボタン群 */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {KANA_GROUPS.map((group) => (
              <div key={group.rowLabel} className="inline-flex items-center gap-0.5">
                {group.chars.map((ch) => {
                  const active = !submittedKeyword && selectedInitial === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        setKeyword('');
                        setSubmittedKeyword('');
                        setSelectedInitial(ch);
                      }}
                      className={`min-w-7 rounded px-1.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      {showRomaji && KANA_ROMAJI[ch] ? (
                        ch === 'その他' ? (
                          <span>{KANA_ROMAJI[ch]}</span>
                        ) : (
                          <span className="inline-flex items-baseline gap-0.5">
                            <span>{ch}</span>
                            <span className="text-[9px] font-normal opacity-75">
                              {KANA_ROMAJI[ch]}
                            </span>
                          </span>
                        )
                      ) : (
                        ch
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">{t('browser.kanaNote')}</p>
        </div>

        {/* エラー */}
        {error && (
          <div className="border-b border-rose-500/30 bg-rose-950/50 px-5 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* コンテンツ領域 */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {mode === 'authors' ? (
            <>
              {/* 左ペイン：作家一覧 */}
              <div className="flex w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-950/40">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2 text-xs text-slate-400">
                  <span>
                    {submittedKeyword ? `検索「${submittedKeyword}」` : `「${selectedInitial}」の作家`}
                  </span>
                  <span className="font-mono text-slate-300">{authors.length}人</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {loadingList ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                      読み込み中...
                    </div>
                  ) : authors.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      該当する作家がいません
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {authors.map((a) => {
                        const isSelected = a.author === selectedAuthor;
                        return (
                          <button
                            key={a.author}
                            type="button"
                            onClick={() => setSelectedAuthor(a.author)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                              isSelected
                                ? 'bg-indigo-600/25 text-indigo-100 ring-1 ring-indigo-500/50'
                                : 'text-slate-300 hover:bg-slate-800/70'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{a.author}</div>
                              {showRomaji && a.authorRomaji ? (
                                <div className="truncate text-[10px] text-indigo-300/90">
                                  {a.authorRomaji}
                                </div>
                              ) : (
                                a.authorReading && (
                                  <div className="truncate text-[10px] text-slate-500">
                                    {a.authorReading}
                                  </div>
                                )
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                              <span>{a.workCount}</span>
                              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 右ペイン：選択した作家の全作品一覧 */}
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-2 text-xs text-slate-400">
                  <span>
                    {selectedAuthor ? (
                      <>
                        <strong className="text-slate-100">{selectedAuthor}</strong> の公開作品
                      </>
                    ) : (
                      '左から作家を選択してください'
                    )}
                  </span>
                  {selectedAuthor && (
                    <span className="font-mono text-slate-300">{authorWorks.length}作品</span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {loadingWorks ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                      作品一覧を読み込み中...
                    </div>
                  ) : authorWorks.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      該当する作品がありません
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {authorWorks.map((item) => (
                        <button
                          key={item.workId}
                          type="button"
                          onClick={() => handlePickWork(item)}
                          className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left transition hover:border-indigo-500/60 hover:bg-slate-800/70"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-100 group-hover:text-indigo-200">
                              {item.title}
                            </div>
                            {showRomaji && item.titleRomaji && (
                              <div className="mt-0.5 text-[11px] text-indigo-300/85">
                                {item.titleRomaji}
                              </div>
                            )}
                            {item.subtitle && (
                              <div className="mt-0.5 text-[11px] text-slate-400">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                              {item.orthography}
                            </span>
                            <span className="font-medium text-indigo-400 opacity-80 group-hover:opacity-100">
                              {t('browser.pickWork')}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* 作品別（50音）モード */
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-2 text-xs text-slate-400">
                <span>
                  {submittedKeyword ? `検索「${submittedKeyword}」` : `「${selectedInitial}」の作品一覧`}
                </span>
                <span className="font-mono text-slate-300">
                  {works.length.toLocaleString()} / {worksTotal.toLocaleString()} 作品
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {loadingList && works.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                    作品一覧を読み込み中...
                  </div>
                ) : works.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    該当する作品がありません
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {works.map((item) => (
                        <button
                          key={item.workId}
                          type="button"
                          onClick={() => handlePickWork(item)}
                          className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left transition hover:border-indigo-500/60 hover:bg-slate-800/70"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-100 group-hover:text-indigo-200">
                              {item.title}
                            </div>
                            {showRomaji && item.titleRomaji && (
                              <div className="mt-0.5 text-[11px] text-indigo-300/85">
                                {item.titleRomaji}
                              </div>
                            )}
                            <div className="mt-0.5 text-xs text-slate-400">
                              {item.author}
                              {showRomaji && item.authorRomaji ? ` (${item.authorRomaji})` : ''}
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                              {item.orthography}
                            </span>
                            <span className="font-medium text-indigo-400">
                              {t('catalog.loadAction')}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>

                    {works.length < worksTotal && (
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          disabled={loadingList}
                          onClick={() => void fetchWorks(works.length, true)}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          {loadingList && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {t('browser.loadMore', {
                            count: (worksTotal - works.length).toLocaleString(),
                          })}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
