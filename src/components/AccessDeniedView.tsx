import { Lock, LogOut, RefreshCw } from 'lucide-react';
import { signInWithGoogle, signOutUser } from '../firebase';
import { BOOTSTRAPPED_ADMIN_EMAIL, DEFAULT_SHOP_NAME } from '../types';

interface AccessDeniedViewProps {
  userEmail: string | null;
}

export function AccessDeniedView({ userEmail }: AccessDeniedViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="bg-[#121B4F] text-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="8" fill="#F5B51B" />
              <text
                x="16"
                y="22"
                textAnchor="middle"
                fill="#121B4F"
                fontSize="15"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                S
              </text>
            </svg>
            <span className="text-base font-semibold tracking-tight text-white">
              {DEFAULT_SHOP_NAME}
            </span>
          </div>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="min-h-[40px] px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">
            Accès non autorisé
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Le compte{' '}
            <span className="font-semibold text-slate-900">
              {userEmail ?? 'actuel'}
            </span>{' '}
            n'a pas encore été ajouté à la boutique.
          </p>
          <p className="text-xs text-slate-500 leading-relaxed mb-6">
            Demandez à l'administrateur ({BOOTSTRAPPED_ADMIN_EMAIL}) d'autoriser
            cette adresse email en lecture seule depuis « Gérer les accès », ou
            connectez-vous avec le compte administrateur.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Changer de compte
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Se déconnecter
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
