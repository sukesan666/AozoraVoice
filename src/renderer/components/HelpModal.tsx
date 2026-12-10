import React from 'react';
import { BookOpen, ExternalLink, Heart, HelpCircle, Info, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenExternalUrl: (url: string) => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, onOpenExternalUrl }) => {
  const { t, locale } = useI18n();
  if (!open) return null;
  const isJa = locale === 'ja';

  return (
    <div data-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* ヘッダ */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-100">{t('help.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 本文 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
          {/* 青空文庫への寄付・支援カード */}
          <div className="space-y-2.5 rounded-xl border border-rose-500/35 bg-rose-950/20 p-4">
            <div className="flex items-center gap-2 font-bold text-rose-200">
              <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
              <span>{t('help.donateTitle')}</span>
            </div>
            <p className="leading-relaxed text-slate-300">{t('help.donateDesc')}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenExternalUrl('https://honnomirai.net/')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-rose-500"
              >
                <Heart className="h-3.5 w-3.5" />
                {t('help.donateButton')}
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenExternalUrl('https://www.aozora.gr.jp/')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 transition hover:bg-slate-700"
              >
                <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                {t('help.aozoraSiteButton')}
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* かんたん使い方ガイド */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="font-semibold text-slate-200">{t('help.guideTitle')}</div>
            <ul className="space-y-1.5 leading-relaxed text-slate-300">
              <li>{t('help.guideStep1')}</li>
              <li>{t('help.guideStep2')}</li>
              <li>{t('help.guideStep3')}</li>
              <li>{t('help.guideStep4')}</li>
            </ul>
          </div>

          {/* ヒント・クレジット */}
          <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Info className="h-3.5 w-3.5 text-indigo-400" />
              <span>{t('help.tipsTitle')}</span>
            </div>
            <p className="leading-relaxed text-slate-400">{t('help.tipsShortcut')}</p>
            <p className="leading-relaxed text-slate-400">{t('help.tipsCredit')}</p>
          </div>

          {/* 学習辞書のデータ出典（CC BY-SA の表示義務） */}
          <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
              <span>{isJa ? '学習辞書のデータ出典' : 'Learner dictionary data'}</span>
            </div>
            <p className="leading-relaxed text-slate-400">
              {isJa
                ? '語の意味・アクセント・JLPT レベルの表示には、次のデータの一部を抜き出して加工したものを使っています。'
                : 'Word meanings, pitch accents and JLPT levels use excerpts adapted from the following data.'}
            </p>
            <ul className="space-y-1 leading-relaxed text-slate-400">
              <li>
                {isJa ? '意味（英訳）: ' : 'Meanings: '}
                <button
                  type="button"
                  onClick={() => onOpenExternalUrl('https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project')}
                  className="text-indigo-300 underline-offset-2 hover:underline"
                >
                  JMdict
                </button>{' '}
                © Electronic Dictionary Research and Development Group (EDRDG)
              </li>
              <li>
                {isJa ? 'アクセント: ' : 'Pitch accent: '}
                <button
                  type="button"
                  onClick={() => onOpenExternalUrl('https://github.com/mifunetoshiro/kanjium')}
                  className="text-indigo-300 underline-offset-2 hover:underline"
                >
                  kanjium
                </button>
              </li>
              <li>
                {isJa
                  ? 'JLPT レベル: OpenJLPT（Jonathan Waller 氏のレベル別単語リストに基づく）'
                  : "JLPT levels: OpenJLPT (based on Jonathan Waller's JLPT word lists)"}
              </li>
            </ul>
            <p className="leading-relaxed text-slate-400">
              {isJa ? 'いずれも ' : 'All are licensed under '}
              <button
                type="button"
                onClick={() => onOpenExternalUrl('https://creativecommons.org/licenses/by-sa/4.0/deed.ja')}
                className="text-indigo-300 underline-offset-2 hover:underline"
              >
                CC BY-SA 4.0
              </button>
              {isJa
                ? ' で提供されています。このアプリに収録した辞書データも同じ条件で利用できます。'
                : '. The dictionary data bundled with this app is available under the same license.'}
            </p>
          </div>
        </div>

        {/* フッタ */}
        <div className="flex justify-end border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            {t('export.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
