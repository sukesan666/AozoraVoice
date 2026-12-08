import React from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';

interface UnsavedConfirmModalProps {
  open: boolean;
  documentTitle: string;
  saving: boolean;
  onSaveAndContinue: () => void;
  onDiscardAndContinue: () => void;
  onCancel: () => void;
}

export const UnsavedConfirmModal: React.FC<UnsavedConfirmModalProps> = ({
  open,
  documentTitle,
  saving,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}) => {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div data-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900 shadow-2xl">
        <div className="flex items-start gap-3 p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-100">{t('unsaved.title')}</h3>
            <p className="text-xs leading-relaxed text-slate-300">
              {t('unsaved.body', { title: documentTitle })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 bg-slate-950/50 px-5 py-3.5">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-50"
          >
            {t('editor.cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onDiscardAndContinue}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('unsaved.discard')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveAndContinue}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? t('ai.saving') : t('unsaved.saveAndContinue')}
          </button>
        </div>
      </div>
    </div>
  );
};
