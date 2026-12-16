import React, { useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, ArrowRight, LogOut, ShieldCheck } from 'lucide-react';
import { AUTHORIZED_MANAGER_EMAIL, auth, googleProvider } from '../firebase';

interface AuthGateProps {
  authReady: boolean;
  user: User | null;
}

export function AuthGate({ authReady, user }: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Échec de connexion Google.';
      setErrorMsg(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const isUnauthorizedUser =
    user &&
    (user.email?.toLowerCase() !== AUTHORIZED_MANAGER_EMAIL.toLowerCase() ||
      !user.emailVerified);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Vérification de la session administrative…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB] grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 bg-white border-r border-slate-200">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/institutional_seal_emblem_1797449634635.jpg"
            alt="Emblème Direction Provinciale"
            referrerPolicy="no-referrer"
            className="w-10 h-10 object-contain rounded border border-slate-200 bg-white p-0.5"
          />
          <div>
            <div className="text-sm font-semibold text-slate-900">Registre Provincial</div>
            <div className="text-xs text-slate-500">Direction Provinciale</div>
          </div>
        </div>

        <div className="my-12 max-w-md space-y-6">
          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight text-balance">
              Gestion centralisée des remises, dotations et restitutions
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Espace réservé au gestionnaire responsable pour le suivi des opérations principales,
              des mouvements de stock, des équipements réutilisables et l’édition des décharges
              officielles au format A4.
            </p>
          </div>

          {isUnauthorizedUser ? (
            <div className="p-4 bg-red-50/70 border border-red-200 rounded-md space-y-3">
              <div className="flex items-start gap-2.5 text-sm text-[#DC2626]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium">Accès refusé pour ce compte</div>
                  <p className="text-xs text-red-700 mt-1">
                    Le compte connecté ({user.email || 'inconnu'}) n’est pas autorisé. Seul le
                    compte administrateur désigné ({AUTHORIZED_MANAGER_EMAIL}) peut accéder au
                    registre.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Changer de compte Google
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-between px-5 py-3 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4" />
                  {signingIn
                    ? 'Connexion en cours…'
                    : 'Se connecter avec Google (Compte Gestionnaire)'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-slate-500">
                Accès strictement limité au gestionnaire autorisé :{' '}
                <span className="font-mono text-slate-700">{AUTHORIZED_MANAGER_EMAIL}</span>
              </p>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-400">
          Système administratif mono-gestionnaire · Persistance Cloud Firestore
        </div>
      </div>

      <div className="hidden lg:block lg:col-span-7 relative bg-slate-900 overflow-hidden">
        <img
          src="/src/assets/images/provincial_admin_building_1797449634507.jpg"
          alt="Siège administratif de la Direction Provinciale"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 max-w-xl text-white space-y-2">
          <div className="text-xs font-medium text-slate-200">
            Architecture hiérarchique des dossiers
          </div>
          <p className="text-lg font-medium leading-snug">
            Une opération principale regroupe l’ensemble de ses transactions, le suivi des stocks
            ou restitutions, et archive automatiquement chaque décharge PDF.
          </p>
        </div>
      </div>
    </div>
  );
}
