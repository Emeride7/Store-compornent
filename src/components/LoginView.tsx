import { useState } from 'react';
import { Cloud, Lock, Smartphone } from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { DEFAULT_SHOP_NAME } from '../types';

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Connexion annulée. Vous pouvez réessayer à tout moment.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les fenêtres contextuelles et réessayez.'
        );
      } else {
        setError('Impossible de vous connecter pour le moment. Réessayez.');
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="bg-[#121B4F] text-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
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
          <span className="text-xs text-slate-300 whitespace-nowrap shrink-0 hidden sm:inline">
            Grille tarifaire boutique
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[#121B4F] mb-3">
              Gestion des prix en FCFA
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance mb-4">
              Tous les prix de votre boutique, accessibles partout.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
              Consultez instantanément les prix d'achat, prix de vente et marges
              depuis votre téléphone, tablette ou ordinateur. L'administrateur gère
              le catalogue, et les comptes autorisés le consultent en lecture seule.
            </p>

            <div className="space-y-4 border-t border-slate-200 pt-6">
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#121B4F] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Multi-appareils en temps réel
                  </h2>
                  <p className="text-sm text-slate-600">
                    Toute modification effectuée par l'administrateur apparaît aussitôt sur les appareils autorisés.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Cloud className="w-5 h-5 text-[#121B4F] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Catalogue partagé et sauvegardé
                  </h2>
                  <p className="text-sm text-slate-600">
                    Les articles et catégories restent enregistrés en sécurité dans le cloud.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-[#121B4F] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Droits Admin & Lecture seule
                  </h2>
                  <p className="text-sm text-slate-600">
                    Seul l'administrateur peut ajouter, modifier ou supprimer ; les autres comptes autorisés consultent les prix sans risque d'erreur.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-xl font-semibold text-slate-900 mb-2">
                Connexion à la boutique
              </h2>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Connectez-vous avec votre compte Google administrateur ou un compte autorisé en lecture.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleLogin}
                disabled={loading}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {loading ? 'Connexion en cours...' : 'Se connecter avec Google'}
              </button>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 text-xs text-slate-500 flex items-center justify-between">
          <span>{DEFAULT_SHOP_NAME}</span>
          <span>Tarifs en FCFA</span>
        </div>
      </footer>
    </div>
  );
}
