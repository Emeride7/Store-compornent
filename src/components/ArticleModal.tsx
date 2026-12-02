import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, X } from 'lucide-react';
import { Article, BLUEPRINT_LIMITS, Category } from '../types';
import {
  calculerMarge,
  formatFCFA,
  sanitizePrice,
  sanitizeString,
} from '../utils/format';

interface ArticleModalProps {
  isOpen: boolean;
  article: Article | null;
  categories: Category[];
  onClose: () => void;
  onSave: (payload: {
    designation: string;
    categorieId: string;
    prixAchat: number;
    prixVente: number;
    unite: string;
    notes: string;
  }) => Promise<boolean>;
  onCreateCategoryInline: (nom: string) => Promise<string | null>;
}

export function ArticleModal({
  isOpen,
  article,
  categories,
  onClose,
  onSave,
  onCreateCategoryInline,
}: ArticleModalProps) {
  const [designation, setDesignation] = useState('');
  const [categorieId, setCategorieId] = useState('');
  const [prixAchat, setPrixAchat] = useState('');
  const [prixVente, setPrixVente] = useState('');
  const [unite, setUnite] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [showInlineCat, setShowInlineCat] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const [errors, setErrors] = useState<{
    designation?: string;
    categorieId?: string;
    prixAchat?: string;
    prixVente?: string;
    inlineCat?: string;
  }>({});

  useEffect(() => {
    if (!isOpen) return;
    if (article) {
      setDesignation(article.designation);
      setCategorieId(article.categorieId);
      setPrixAchat(String(article.prixAchat));
      setPrixVente(String(article.prixVente));
      setUnite(article.unite || '');
      setNotes(article.notes || '');
    } else {
      setDesignation('');
      setCategorieId(categories[0]?.id ?? '');
      setPrixAchat('');
      setPrixVente('');
      setUnite('');
      setNotes('');
    }
    setErrors({});
    setShowInlineCat(categories.length === 0);
    setInlineCatName('');
  }, [isOpen, article, categories]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasPrices = prixAchat !== '' && prixVente !== '';
  const parsedAchat = parseFloat(prixAchat);
  const parsedVente = parseFloat(prixVente);
  const margin = hasPrices
    ? calculerMarge(
        Number.isFinite(parsedAchat) ? parsedAchat : 0,
        Number.isFinite(parsedVente) ? parsedVente : 0
      )
    : null;

  const handleInlineCategoryCreate = async () => {
    const clean = sanitizeString(inlineCatName, BLUEPRINT_LIMITS.CATEGORY_NOM_MAX);
    if (!clean) {
      setErrors((prev) => ({
        ...prev,
        inlineCat: 'Saisissez un nom de catégorie',
      }));
      return;
    }
    setCreatingCat(true);
    const newId = await onCreateCategoryInline(clean);
    setCreatingCat(false);
    if (newId) {
      setCategorieId(newId);
      setInlineCatName('');
      setShowInlineCat(false);
      setErrors((prev) => ({ ...prev, categorieId: undefined, inlineCat: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};

    const cleanDesignation = sanitizeString(
      designation,
      BLUEPRINT_LIMITS.ARTICLE_DESIGNATION_MAX
    );
    if (!cleanDesignation) {
      nextErrors.designation = 'La désignation est obligatoire.';
    }

    if (!categorieId) {
      nextErrors.categorieId = 'Sélectionnez ou créez une catégorie.';
    }

    const paNum = parseFloat(prixAchat);
    if (prixAchat === '' || !Number.isFinite(paNum) || paNum < 0) {
      nextErrors.prixAchat = "Indiquez un prix d'achat positif ou nul.";
    } else if (paNum > BLUEPRINT_LIMITS.MAX_PRICE) {
      nextErrors.prixAchat = 'Prix trop élevé.';
    }

    const pvNum = parseFloat(prixVente);
    if (prixVente === '' || !Number.isFinite(pvNum) || pvNum < 0) {
      nextErrors.prixVente = 'Indiquez un prix de vente positif ou nul.';
    } else if (pvNum > BLUEPRINT_LIMITS.MAX_PRICE) {
      nextErrors.prixVente = 'Prix trop élevé.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    const ok = await onSave({
      designation: cleanDesignation,
      categorieId,
      prixAchat: sanitizePrice(paNum),
      prixVente: sanitizePrice(pvNum),
      unite: sanitizeString(unite, BLUEPRINT_LIMITS.ARTICLE_UNITE_MAX),
      notes: sanitizeString(notes, BLUEPRINT_LIMITS.ARTICLE_NOTES_MAX),
    });
    setSaving(false);

    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white sm:rounded-xl rounded-t-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="article-modal-title" className="text-lg font-semibold text-slate-900">
            {article ? "Modifier l'article" : 'Nouvel article'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="article-designation"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Désignation <span className="text-red-600">*</span>
            </label>
            <input
              id="article-designation"
              type="text"
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                if (errors.designation) setErrors((p) => ({ ...p, designation: undefined }));
              }}
              maxLength={BLUEPRINT_LIMITS.ARTICLE_DESIGNATION_MAX}
              placeholder="Ex : Bidon d'huile végétale 5L"
              autoFocus
              className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F] ${
                errors.designation ? 'border-red-500' : 'border-slate-300'
              }`}
            />
            {errors.designation && (
              <p className="mt-1 text-xs text-red-600">{errors.designation}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="article-categorie"
                  className="block text-sm font-medium text-slate-700"
                >
                  Catégorie <span className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowInlineCat((v) => !v)}
                  className="text-xs font-medium text-[#121B4F] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {showInlineCat ? 'Choisir existante' : '+ Nouvelle'}
                </button>
              </div>

              {showInlineCat ? (
                <div className="space-y-1.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inlineCatName}
                      onChange={(e) => {
                        setInlineCatName(e.target.value);
                        if (errors.inlineCat) setErrors((p) => ({ ...p, inlineCat: undefined }));
                      }}
                      maxLength={BLUEPRINT_LIMITS.CATEGORY_NOM_MAX}
                      placeholder="Nom catégorie..."
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    />
                    <button
                      type="button"
                      onClick={handleInlineCategoryCreate}
                      disabled={creatingCat}
                      className="min-h-[44px] px-3 rounded-lg bg-[#121B4F] text-white text-xs font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {creatingCat ? '...' : 'Créer'}
                    </button>
                  </div>
                  {errors.inlineCat && (
                    <p className="text-xs text-red-600">{errors.inlineCat}</p>
                  )}
                </div>
              ) : (
                <select
                  id="article-categorie"
                  value={categorieId}
                  onChange={(e) => {
                    setCategorieId(e.target.value);
                    if (errors.categorieId) setErrors((p) => ({ ...p, categorieId: undefined }));
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F] ${
                    errors.categorieId ? 'border-red-500' : 'border-slate-300'
                  }`}
                >
                  <option value="">Sélectionner...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nom}
                    </option>
                  ))}
                </select>
              )}
              {errors.categorieId && (
                <p className="mt-1 text-xs text-red-600">{errors.categorieId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="article-unite"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Unité / Format
              </label>
              <input
                id="article-unite"
                type="text"
                value={unite}
                onChange={(e) => setUnite(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.ARTICLE_UNITE_MAX}
                placeholder="Ex : Pièce, Carton, Kg"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="article-achat"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Prix d'achat (FCFA) <span className="text-red-600">*</span>
              </label>
              <input
                id="article-achat"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={prixAchat}
                onChange={(e) => {
                  setPrixAchat(e.target.value);
                  if (errors.prixAchat) setErrors((p) => ({ ...p, prixAchat: undefined }));
                }}
                placeholder="0"
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-num rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F] ${
                  errors.prixAchat ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {errors.prixAchat && (
                <p className="mt-1 text-xs text-red-600">{errors.prixAchat}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="article-vente"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Prix de vente (FCFA) <span className="text-red-600">*</span>
              </label>
              <input
                id="article-vente"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={prixVente}
                onChange={(e) => {
                  setPrixVente(e.target.value);
                  if (errors.prixVente) setErrors((p) => ({ ...p, prixVente: undefined }));
                }}
                placeholder="0"
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-num rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F] ${
                  errors.prixVente ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {errors.prixVente && (
                <p className="mt-1 text-xs text-red-600">{errors.prixVente}</p>
              )}
            </div>
          </div>

          {margin && (
            <div
              className={`rounded-lg border px-4 py-3 flex items-center justify-between gap-4 ${
                margin.status === 'negative'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : margin.status === 'zero'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                {margin.status === 'negative' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {margin.status === 'negative'
                    ? 'Attention : vente à perte'
                    : margin.status === 'zero'
                    ? 'Marge nulle'
                    : 'Marge estimée'}
                </span>
              </div>
              <div className="text-right font-num text-sm font-semibold whitespace-nowrap">
                {margin.montant > 0 ? '+' : ''}
                {formatFCFA(margin.montant)}
                {margin.pourcentage !== null && (
                  <span className="ml-2 text-xs font-medium opacity-80">
                    ({margin.pourcentage > 0 ? '+' : ''}
                    {margin.pourcentage.toFixed(1)} %)
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="article-notes"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Note de prix (optionnel)
            </label>
            <input
              id="article-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.ARTICLE_NOTES_MAX}
              placeholder="Ex : Prix gros à partir de 5 unités : 4 500 FCFA"
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
