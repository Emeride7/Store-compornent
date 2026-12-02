import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types';
import { sanitizeString } from '../utils/format';

interface ShopSettingsModalProps {
  isOpen: boolean;
  currentName: string;
  onClose: () => void;
  onSave: (shopName: string) => Promise<boolean>;
}

export function ShopSettingsModal({
  isOpen,
  currentName,
  onClose,
  onSave,
}: ShopSettingsModalProps) {
  const [shopName, setShopName] = useState(currentName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setShopName(currentName);
    setError(null);
  }, [isOpen, currentName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeString(shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
    if (!clean) {
      setError('Le nom de la boutique ne peut pas être vide.');
      return;
    }
    setSaving(true);
    const ok = await onSave(clean);
    setSaving(false);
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
      aria-labelledby="shop-settings-title"
    >
      <div className="w-full sm:max-w-md bg-white sm:rounded-xl rounded-t-2xl border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="shop-settings-title" className="text-lg font-semibold text-slate-900">
            Nom de la boutique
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
              htmlFor="shop-name-input"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Nom affiché sur tous vos appareils
            </label>
            <input
              id="shop-name-input"
              type="text"
              value={shopName}
              onChange={(e) => {
                setShopName(e.target.value);
                if (error) setError(null);
              }}
              maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
              autoFocus
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
            />
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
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
