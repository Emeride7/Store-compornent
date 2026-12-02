import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, Shield, User, X } from 'lucide-react';
import { EffectiveRole, ShopSession } from '../types';

interface SessionSwitcherModalProps {
  isOpen: boolean;
  sessions: ShopSession[];
  activeSessionId: string | null;
  googleAuthority: EffectiveRole;
  onClose: () => void;
  onSwitchSession: (session: ShopSession | null, pin?: string) => Promise<{
    ok: boolean;
    error?: string;
  }>;
}

export function SessionSwitcherModal({
  isOpen,
  sessions,
  activeSessionId,
  googleAuthority,
  onClose,
  onSwitchSession,
}: SessionSwitcherModalProps) {
  const [pinTarget, setPinTarget] = useState<ShopSession | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPinTarget(null);
    setPinInput('');
    setError(null);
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

  const canAccessAdmin = googleAuthority === 'admin';

  const handleSelect = async (session: ShopSession) => {
    if (session.role === 'admin' && !canAccessAdmin) {
      setError('Ce compte Google est limité aux sessions user (lecture seule).');
      return;
    }
    if (session.hasPin && session.id !== activeSessionId) {
      setPinTarget(session);
      setPinInput('');
      setError(null);
      return;
    }

    setVerifying(true);
    const res = await onSwitchSession(session);
    setVerifying(false);
    if (res.ok) {
      onClose();
    } else if (res.error) {
      setError(res.error);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    if (!pinInput.trim()) {
      setError('Saisissez le code PIN de cette session.');
      return;
    }
    setVerifying(true);
    const res = await onSwitchSession(pinTarget, pinInput.trim());
    setVerifying(false);
    if (res.ok) {
      onClose();
    } else {
      setError(res.error ?? 'Code PIN incorrect.');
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
      aria-labelledby="switcher-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white sm:rounded-xl rounded-t-2xl border border-slate-200 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="switcher-modal-title" className="text-lg font-semibold text-slate-900">
              {pinTarget ? `Déverrouiller « ${pinTarget.name} »` : 'Changer de session'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {pinTarget
                ? `Session ${pinTarget.role} protégée par code PIN`
                : 'Sélectionnez la session active sur cet appareil'}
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

        <div className="p-6 space-y-4 overflow-y-auto">
          {pinTarget ? (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="unlock-pin"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Code PIN
                </label>
                <input
                  id="unlock-pin"
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                  placeholder="Entrez le code PIN"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-num rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                />
                {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPinTarget(null);
                    setError(null);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={verifying}
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] disabled:opacity-60 cursor-pointer"
                >
                  {verifying ? 'Vérification...' : 'Ouvrir la session'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {sessions.map((s) => {
                  const isCurrent = s.id === activeSessionId;
                  const lockedByGoogleRole = s.role === 'admin' && !canAccessAdmin;

                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        disabled={verifying || lockedByGoogleRole}
                        onClick={() => void handleSelect(s)}
                        className={`w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors first:rounded-t-lg last:rounded-b-lg ${
                          lockedByGoogleRole
                            ? 'opacity-50 cursor-not-allowed bg-slate-50'
                            : isCurrent
                            ? 'bg-slate-50 cursor-default'
                            : 'bg-white hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {s.name}
                            </span>
                            {isCurrent && (
                              <span className="text-xs font-semibold text-emerald-700">
                                · Active
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            {s.role === 'admin' ? (
                              <Shield className="w-3.5 h-3.5 text-[#121B4F]" aria-hidden="true" />
                            ) : (
                              <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            )}
                            <span>
                              {s.role} ·{' '}
                              {s.role === 'admin' ? 'Tous droits' : 'Lecture seule'}
                            </span>
                          </p>
                        </div>

                        <div className="shrink-0 text-slate-400">
                          {lockedByGoogleRole ? (
                            <Lock className="w-4 h-4" aria-hidden="true" />
                          ) : s.hasPin && !isCurrent ? (
                            <KeyRound className="w-4 h-4" aria-hidden="true" />
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
