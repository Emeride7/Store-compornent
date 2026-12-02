import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Article, BLUEPRINT_LIMITS, Category } from '../types';
import { sanitizeString } from '../utils/format';

interface CategoriesModalProps {
  isOpen: boolean;
  categories: Category[];
  articles: Article[];
  onClose: () => void;
  onAdd: (nom: string) => Promise<boolean>;
  onRename: (id: string, nom: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

export function CategoriesModal({
  isOpen,
  categories,
  articles,
  onClose,
  onAdd,
  onRename,
  onDelete,
}: CategoriesModalProps) {
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNewName('');
    setError(null);
    setEditingId(null);
    setConfirmDeleteId(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeString(newName, BLUEPRINT_LIMITS.CATEGORY_NOM_MAX);
    if (!clean) {
      setError('Saisissez un nom de catégorie.');
      return;
    }
    const duplicate = categories.some(
      (c) => c.nom.toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      setError('Cette catégorie existe déjà.');
      return;
    }

    setError(null);
    setAdding(true);
    const ok = await onAdd(clean);
    setAdding(false);
    if (ok) setNewName('');
  };

  const handleRenameSubmit = async (id: string) => {
    const clean = sanitizeString(editingName, BLUEPRINT_LIMITS.CATEGORY_NOM_MAX);
    if (!clean) return;
    const duplicate = categories.some(
      (c) => c.id !== id && c.nom.toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      setError('Une autre catégorie porte déjà ce nom.');
      return;
    }
    setError(null);
    const ok = await onRename(id, clean);
    if (ok) {
      setEditingId(null);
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
      aria-labelledby="categories-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white sm:rounded-xl rounded-t-2xl border border-slate-200 max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="categories-modal-title" className="text-lg font-semibold text-slate-900">
              Catégories
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {categories.length} catégorie{categories.length > 1 ? 's' : ''} enregistrée
              {categories.length > 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <form onSubmit={handleAdd} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={BLUEPRINT_LIMITS.CATEGORY_NOM_MAX}
                placeholder="Nouvelle catégorie (ex : Boissons)"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
              />
              <button
                type="submit"
                disabled={adding}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {adding ? 'Ajout...' : 'Ajouter'}
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </form>

          {categories.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm text-slate-600">
                Aucune catégorie pour le moment.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Ajoutez votre première catégorie ci-dessus pour classer vos articles.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {categories.map((cat) => {
                const linkedCount = articles.filter(
                  (a) => a.categorieId === cat.id
                ).length;
                const isEditing = editingId === cat.id;
                const isConfirmingDelete = confirmDeleteId === cat.id;

                return (
                  <li
                    key={cat.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 bg-white first:rounded-t-lg last:rounded-b-lg"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.CATEGORY_NOM_MAX}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleRenameSubmit(cat.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(cat.id)}
                          aria-label="Valider le nom"
                          className="w-9 h-9 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Annuler la modification"
                          className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {cat.nom}
                          </p>
                          <p className="text-xs text-slate-500 font-num">
                            {linkedCount} article{linkedCount > 1 ? 's' : ''}
                          </p>
                        </div>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDelete(cat.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(cat.id);
                                setEditingName(cat.nom);
                                setConfirmDeleteId(null);
                              }}
                              aria-label={`Renommer ${cat.nom}`}
                              title="Renommer"
                              className="w-9 h-9 rounded-lg text-slate-500 hover:text-[#121B4F] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (linkedCount > 0) {
                                  setError(
                                    `Impossible de supprimer « ${cat.nom} » : ${linkedCount} article${
                                      linkedCount > 1 ? 's' : ''
                                    } y ${linkedCount > 1 ? 'sont' : 'est'} rattaché${
                                      linkedCount > 1 ? 's' : ''
                                    }.`
                                  );
                                  return;
                                }
                                setError(null);
                                setConfirmDeleteId(cat.id);
                              }}
                              aria-label={`Supprimer ${cat.nom}`}
                              title="Supprimer"
                              className="w-9 h-9 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
