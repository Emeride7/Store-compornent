import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Article } from '../types';
import { formatFCFA } from '../utils/format';

interface DeleteModalProps {
  article: Article | null;
  onClose: () => void;
  onConfirm: (id: string) => Promise<boolean>;
}

export function DeleteModal({ article, onClose, onConfirm }: DeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!article) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [article, onClose]);

  if (!article) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    const ok = await onConfirm(article.id);
    setDeleting(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white sm:rounded-xl rounded-t-2xl border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="delete-modal-title" className="text-lg font-semibold text-slate-900">
            Supprimer l'article
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-slate-600 leading-relaxed">
            Voulez-vous vraiment retirer{' '}
            <span className="font-semibold text-slate-900">{article.designation}</span>{' '}
            (<span className="font-num">{formatFCFA(article.prixVente)}</span>) de votre
            catalogue ? Cette action est définitive.
          </p>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={deleting}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {deleting ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
