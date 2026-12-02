import React, { useEffect, useState } from 'react';
import {
  Check,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BoutiqueMember,
  MemberRole,
  SessionRole,
  ShopSession,
} from '../types';
import { isValidEmail, normalizeEmail, sanitizeString } from '../utils/format';

interface SessionsModalProps {
  isOpen: boolean;
  sessions: ShopSession[];
  activeSessionId: string | null;
  members: BoutiqueMember[];
  onClose: () => void;
  onCreateSession: (payload: {
    name: string;
    role: SessionRole;
    pin: string;
  }) => Promise<boolean>;
  onUpdateSession: (
    sessionId: string,
    payload: { name: string; role: SessionRole }
  ) => Promise<boolean>;
  onDeleteSession: (sessionId: string) => Promise<boolean>;
  onSelectSession: (session: ShopSession) => void;
  onAddMember: (payload: {
    email: string;
    role: MemberRole;
    label: string;
  }) => Promise<boolean>;
  onUpdateMemberRole: (memberId: string, role: MemberRole) => Promise<boolean>;
  onRemoveMember: (memberId: string) => Promise<boolean>;
}

export function SessionsModal({
  isOpen,
  sessions,
  activeSessionId,
  members,
  onClose,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
  onSelectSession,
  onAddMember,
  onUpdateMemberRole,
  onRemoveMember,
}: SessionsModalProps) {
  const [tab, setTab] = useState<'sessions' | 'accounts'>('sessions');

  // New session form
  const [sessionName, setSessionName] = useState('');
  const [sessionRole, setSessionRole] = useState<SessionRole>('user');
  const [sessionPin, setSessionPin] = useState('');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [savingSession, setSavingSession] = useState(false);

  // Edit / Delete session
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editSessionName, setEditSessionName] = useState('');
  const [editSessionRole, setEditSessionRole] = useState<SessionRole>('user');
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(
    null
  );

  // Google account form
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('reader');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    setSessionName('');
    setSessionRole('user');
    setSessionPin('');
    setSessionError(null);
    setEditingSessionId(null);
    setConfirmDeleteSessionId(null);
    setEmail('');
    setLabel('');
    setMemberRole('reader');
    setMemberError(null);
    setConfirmRemoveMemberId(null);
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

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeString(
      sessionName,
      BLUEPRINT_LIMITS.SESSION_NAME_MAX
    );
    if (!cleanName) {
      setSessionError('Indiquez un nom pour cette session (ex : Caisse 1, Moussa).');
      return;
    }
    if (
      sessions.some((s) => s.name.toLowerCase() === cleanName.toLowerCase())
    ) {
      setSessionError('Une session porte déjà ce nom.');
      return;
    }
    const cleanPin = sessionPin.trim();
    if (
      cleanPin !== '' &&
      (cleanPin.length < BLUEPRINT_LIMITS.PIN_MIN ||
        cleanPin.length > BLUEPRINT_LIMITS.PIN_MAX)
    ) {
      setSessionError(
        `Le code PIN doit contenir entre ${BLUEPRINT_LIMITS.PIN_MIN} et ${BLUEPRINT_LIMITS.PIN_MAX} caractères.`
      );
      return;
    }

    setSessionError(null);
    setSavingSession(true);
    const ok = await onCreateSession({
      name: cleanName,
      role: sessionRole,
      pin: cleanPin,
    });
    setSavingSession(false);

    if (ok) {
      setSessionName('');
      setSessionRole('user');
      setSessionPin('');
    }
  };

  const handleSaveSessionEdit = async (sessionId: string) => {
    const cleanName = sanitizeString(
      editSessionName,
      BLUEPRINT_LIMITS.SESSION_NAME_MAX
    );
    if (!cleanName) {
      setSessionError('Le nom de la session ne peut pas être vide.');
      return;
    }
    if (
      sessions.some(
        (s) => s.id !== sessionId && s.name.toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      setSessionError('Une autre session porte déjà ce nom.');
      return;
    }
    setSessionError(null);
    const ok = await onUpdateSession(sessionId, {
      name: cleanName,
      role: editSessionRole,
    });
    if (ok) {
      setEditingSessionId(null);
    }
  };

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setMemberError('Saisissez une adresse email Google valide.');
      return;
    }
    if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      setMemberError('Ce compte est déjà administrateur principal.');
      return;
    }
    if (members.some((m) => m.email === cleanEmail)) {
      setMemberError('Cette adresse email est déjà autorisée.');
      return;
    }

    setMemberError(null);
    setSavingMember(true);
    const ok = await onAddMember({
      email: cleanEmail,
      role: memberRole,
      label: sanitizeString(label, BLUEPRINT_LIMITS.MEMBER_LABEL_MAX),
    });
    setSavingMember(false);

    if (ok) {
      setEmail('');
      setLabel('');
      setMemberRole('reader');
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
      aria-labelledby="sessions-modal-title"
    >
      <div className="w-full sm:max-w-xl bg-white sm:rounded-xl rounded-t-2xl border border-slate-200 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="sessions-modal-title" className="text-lg font-semibold text-slate-900">
              Sessions & Accès
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Créez des sessions nommées <span className="font-medium">user</span> ou{' '}
              <span className="font-medium">admin</span> et gérez les comptes autorisés.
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

        {/* Segmented Tabs */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('sessions')}
              className={`flex-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'sessions'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sessions ({sessions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`flex-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'accounts'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Comptes Google ({members.length + 1})
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {tab === 'sessions' ? (
            <>
              <form onSubmit={handleCreateSession} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="session-name"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Nom de la session <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="session-name"
                      type="text"
                      value={sessionName}
                      onChange={(e) => {
                        setSessionName(e.target.value);
                        if (sessionError) setSessionError(null);
                      }}
                      maxLength={BLUEPRINT_LIMITS.SESSION_NAME_MAX}
                      placeholder="Ex : Caisse 1, Moussa, Patron"
                      className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="session-role"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Type de session <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="session-role"
                      value={sessionRole}
                      onChange={(e) => setSessionRole(e.target.value as SessionRole)}
                      className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    >
                      <option value="user">user (lecture seule)</option>
                      <option value="admin">admin (tous droits)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="session-pin"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Code PIN (optionnel, conseillé pour admin)
                    </label>
                    <input
                      id="session-pin"
                      type="password"
                      inputMode="numeric"
                      value={sessionPin}
                      onChange={(e) => {
                        setSessionPin(e.target.value);
                        if (sessionError) setSessionError(null);
                      }}
                      maxLength={BLUEPRINT_LIMITS.PIN_MAX}
                      placeholder="Ex : 1234"
                      className="w-full min-h-[42px] px-3 py-2 text-sm font-num rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    />
                  </div>

                  <div className="sm:self-end">
                    <button
                      type="submit"
                      disabled={savingSession}
                      className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      {savingSession ? 'Création...' : 'Créer session'}
                    </button>
                  </div>
                </div>

                {sessionError && <p className="text-xs text-red-600">{sessionError}</p>}
              </form>

              {sessions.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg px-4">
                  <p className="text-sm font-medium text-slate-700">
                    Aucune session créée pour le moment
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Créez par exemple une session <span className="font-medium">Patron (admin)</span>{' '}
                    avec un code PIN et une session <span className="font-medium">Caisse (user)</span>{' '}
                    pour consulter les prix en lecture seule.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {sessions.map((s) => {
                    const isActive = s.id === activeSessionId;
                    const isEditing = editingSessionId === s.id;
                    const isConfirmingDelete = confirmDeleteSessionId === s.id;

                    return (
                      <li
                        key={s.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white first:rounded-t-lg last:rounded-b-lg"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={editSessionName}
                              onChange={(e) => setEditSessionName(e.target.value)}
                              maxLength={BLUEPRINT_LIMITS.SESSION_NAME_MAX}
                              className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#121B4F]"
                            />
                            <select
                              value={editSessionRole}
                              onChange={(e) =>
                                setEditSessionRole(e.target.value as SessionRole)
                              }
                              className="min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#121B4F]"
                            >
                              <option value="user">user</option>
                              <option value="admin">admin</option>
                            </select>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleSaveSessionEdit(s.id)}
                                aria-label="Valider"
                                className="w-9 h-9 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSessionId(null)}
                                aria-label="Annuler"
                                className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {s.name}
                                </p>
                                {isActive && (
                                  <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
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
                                {s.hasPin && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <KeyRound className="w-3 h-3" aria-hidden="true" />
                                      PIN
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteSession(s.id);
                                    setConfirmDeleteSessionId(null);
                                  }}
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                                >
                                  Supprimer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSessionId(null)}
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                                >
                                  Annuler
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 shrink-0">
                                {!isActive && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectSession(s);
                                      onClose();
                                    }}
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-[#121B4F] hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                                  >
                                    Activer
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSessionId(s.id);
                                    setEditSessionName(s.name);
                                    setEditSessionRole(s.role);
                                    setConfirmDeleteSessionId(null);
                                  }}
                                  aria-label={`Modifier ${s.name}`}
                                  title="Modifier"
                                  className="w-9 h-9 rounded-lg text-slate-500 hover:text-[#121B4F] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSessionId(s.id)}
                                  aria-label={`Supprimer ${s.name}`}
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
            </>
          ) : (
            <>
              <form onSubmit={handleAddMemberSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="member-email"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Adresse email Google <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="member-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (memberError) setMemberError(null);
                      }}
                      maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                      placeholder="vendeur@gmail.com"
                      className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="member-label"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Nom / Poste (optionnel)
                    </label>
                    <input
                      id="member-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.MEMBER_LABEL_MAX}
                      placeholder="Ex : Téléphone vendeur"
                      className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="member-role"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Rôle
                    </label>
                    <select
                      id="member-role"
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value as MemberRole)}
                      className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
                    >
                      <option value="reader">user (lecture seule)</option>
                      <option value="admin">admin (tous droits)</option>
                    </select>
                  </div>

                  <div className="sm:self-end">
                    <button
                      type="submit"
                      disabled={savingMember}
                      className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      {savingMember ? 'Ajout...' : 'Autoriser'}
                    </button>
                  </div>
                </div>

                {memberError && <p className="text-xs text-red-600">{memberError}</p>}
              </form>

              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                <li className="px-4 py-3 flex items-center justify-between gap-3 bg-slate-50/70 rounded-t-lg">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {BOOTSTRAPPED_ADMIN_EMAIL}
                    </p>
                    <p className="text-xs text-slate-500 inline-flex items-center gap-1 mt-0.5">
                      <Shield className="w-3.5 h-3.5 text-[#121B4F]" aria-hidden="true" />
                      <span>admin principal · Tous droits</span>
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                    Protégé
                  </span>
                </li>

                {members.map((member) => {
                  const isConfirming = confirmRemoveMemberId === member.id;
                  return (
                    <li
                      key={member.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white last:rounded-b-lg"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {member.email}
                        </p>
                        <p className="text-xs text-slate-500 inline-flex items-center gap-1 mt-0.5">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>
                            {member.role === 'admin'
                              ? 'admin · Tous droits'
                              : 'user · Lecture seule'}
                            {member.label ? ` · ${member.label}` : ''}
                          </span>
                        </p>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await onRemoveMember(member.id);
                              setConfirmRemoveMemberId(null);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                          >
                            Retirer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveMemberId(null)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Rôle pour ${member.email}`}
                            value={member.role}
                            onChange={(e) =>
                              void onUpdateMemberRole(
                                member.id,
                                e.target.value as MemberRole
                              )
                            }
                            className="min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#121B4F]"
                          >
                            <option value="reader">user</option>
                            <option value="admin">admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveMemberId(member.id)}
                            aria-label={`Révoquer l'accès de ${member.email}`}
                            title="Retirer l'accès"
                            className="w-9 h-9 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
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
