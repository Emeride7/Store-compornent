import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  FolderOpen,
  LogOut,
  Minus,
  Pencil,
  Plus,
  Search,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
} from './firebase';
import {
  Article,
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BoutiqueMember,
  Category,
  DEFAULT_SHOP_NAME,
  EffectiveRole,
  MemberRole,
  SessionRole,
  SHOP_ID,
  ShopSession,
  SortOption,
  ToastItem,
} from './types';
import {
  calculerMarge,
  emailToMemberId,
  formatFCFA,
  hashPin,
  isValidEmail,
  normalizeEmail,
  sanitizePrice,
  sanitizeString,
} from './utils/format';
import { LoginView } from './components/LoginView';
import { AccessDeniedView } from './components/AccessDeniedView';
import { ArticleModal } from './components/ArticleModal';
import { CategoriesModal } from './components/CategoriesModal';
import { DeleteModal } from './components/DeleteModal';
import { ShopSettingsModal } from './components/ShopSettingsModal';
import { SessionsModal } from './components/SessionsModal';
import { SessionSwitcherModal } from './components/SessionSwitcherModal';

const ACTIVE_SESSION_STORAGE_KEY = 'boutique_active_session_id';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [googleAuthority, setGoogleAuthority] = useState<EffectiveRole>('none');
  const [roleReady, setRoleReady] = useState(false);

  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sessions, setSessions] = useState<ShopSession[]>([]);
  const [members, setMembers] = useState<BoutiqueMember[]>([]);
  const [shopName, setShopName] = useState(DEFAULT_SHOP_NAME);
  const [hasShopSettings, setHasShopSettings] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const [articleModalOpen, setArticleModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [switcherModalOpen, setSwitcherModalOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  if (fatalError) {
    throw fatalError;
  }

  const updateActiveSessionId = (id: string | null) => {
    setActiveSessionId(id);
    try {
      if (id) {
        localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const pushToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setGoogleAuthority('none');
        setRoleReady(false);
        setArticles([]);
        setCategories([]);
        setSessions([]);
        setMembers([]);
        setShopName(DEFAULT_SHOP_NAME);
        setHasShopSettings(false);
        setDataLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Resolve Google account authority
  useEffect(() => {
    if (!authReady || !user) return;

    const userEmail = normalizeEmail(user.email ?? '');
    if (!userEmail) {
      setGoogleAuthority('none');
      setRoleReady(true);
      return;
    }

    if (userEmail === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified) {
      setGoogleAuthority('admin');
      setRoleReady(true);
      return;
    }

    setRoleReady(false);
    const memberId = emailToMemberId(userEmail);
    const memberPath = `boutique_members/${memberId}`;

    const unsubMember = onSnapshot(
      doc(db, 'boutique_members', memberId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.email === userEmail && data.role === 'admin') {
            setGoogleAuthority('admin');
          } else if (data.email === userEmail && data.role === 'reader') {
            setGoogleAuthority('reader');
          } else {
            setGoogleAuthority('none');
          }
        } else {
          setGoogleAuthority('none');
        }
        setRoleReady(true);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, memberPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => unsubMember();
  }, [authReady, user]);

  // Subscribe to shared boutique data once authorized
  useEffect(() => {
    if (!authReady || !user || !roleReady) return;
    if (googleAuthority !== 'admin' && googleAuthority !== 'reader') {
      setArticles([]);
      setCategories([]);
      setSessions([]);
      setMembers([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let categoriesLoaded = false;
    let articlesLoaded = false;

    const markLoadedIfReady = () => {
      if (categoriesLoaded && articlesLoaded) {
        setDataLoading(false);
      }
    };

    const categoriesPath = `shops/${SHOP_ID}/categories`;
    const categoriesQuery = query(
      collection(db, categoriesPath),
      where('shopId', '==', SHOP_ID)
    );

    const unsubCategories = onSnapshot(
      categoriesQuery,
      (snapshot) => {
        const list: Category[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            shopId: String(data.shopId ?? SHOP_ID),
            createdBy: String(data.createdBy ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        list.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        setCategories(list);
        categoriesLoaded = true;
        markLoadedIfReady();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, categoriesPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const articlesPath = `shops/${SHOP_ID}/articles`;
    const articlesQuery = query(
      collection(db, articlesPath),
      where('shopId', '==', SHOP_ID)
    );

    const unsubArticles = onSnapshot(
      articlesQuery,
      (snapshot) => {
        const list: Article[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            designation: String(data.designation ?? ''),
            categorieId: String(data.categorieId ?? ''),
            prixAchat: Number(data.prixAchat ?? 0),
            prixVente: Number(data.prixVente ?? 0),
            unite: String(data.unite ?? ''),
            notes: String(data.notes ?? ''),
            shopId: String(data.shopId ?? SHOP_ID),
            createdBy: String(data.createdBy ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setArticles(list);
        articlesLoaded = true;
        markLoadedIfReady();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, articlesPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const sessionsPath = `shops/${SHOP_ID}/sessions`;
    const sessionsQuery = query(
      collection(db, sessionsPath),
      where('shopId', '==', SHOP_ID)
    );

    const unsubSessions = onSnapshot(
      sessionsQuery,
      (snapshot) => {
        const list: ShopSession[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            role: data.role === 'admin' ? 'admin' : 'user',
            hasPin: Boolean(data.hasPin),
            shopId: String(data.shopId ?? SHOP_ID),
            createdBy: String(data.createdBy ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        setSessions(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, sessionsPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const settingsDocPath = `shops/${SHOP_ID}/settings/shop`;
    const unsubSettings = onSnapshot(
      doc(db, 'shops', SHOP_ID, 'settings', 'shop'),
      (snap) => {
        if (snap.exists()) {
          setHasShopSettings(true);
          const name = snap.data().shopName;
          if (typeof name === 'string' && name.trim()) {
            setShopName(name.trim());
          }
        } else {
          setHasShopSettings(false);
          setShopName(DEFAULT_SHOP_NAME);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, settingsDocPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    let unsubMembers: (() => void) | undefined;
    if (googleAuthority === 'admin') {
      const membersPath = 'boutique_members';
      const membersQuery = query(
        collection(db, membersPath),
        where('role', 'in', ['admin', 'reader'])
      );
      unsubMembers = onSnapshot(
        membersQuery,
        (snapshot) => {
          const list: BoutiqueMember[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              email: String(data.email ?? ''),
              role: data.role === 'admin' ? 'admin' : 'reader',
              label: String(data.label ?? ''),
              addedBy: String(data.addedBy ?? ''),
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          });
          list.sort((a, b) => a.email.localeCompare(b.email, 'fr'));
          setMembers(list);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, membersPath);
          } catch (err) {
            setFatalError(err instanceof Error ? err : new Error(String(err)));
          }
        }
      );
    } else {
      setMembers([]);
    }

    return () => {
      unsubCategories();
      unsubArticles();
      unsubSessions();
      unsubSettings();
      unsubMembers?.();
    };
  }, [authReady, user, roleReady, googleAuthority]);

  // Keep activeSession synced & enforced
  const activeSession = useMemo(() => {
    if (!activeSessionId) return null;
    return sessions.find((s) => s.id === activeSessionId) ?? null;
  }, [sessions, activeSessionId]);

  useEffect(() => {
    if (activeSessionId && sessions.length > 0 && !activeSession) {
      updateActiveSessionId(null);
    }
  }, [activeSessionId, sessions, activeSession]);

  useEffect(() => {
    if (googleAuthority === 'reader' && activeSession?.role === 'admin') {
      updateActiveSessionId(null);
    }
  }, [googleAuthority, activeSession]);

  // Effective Admin permission: Google account must be admin AND active session (if any) must not be 'user'
  const isAdmin =
    googleAuthority === 'admin' &&
    (!activeSession || activeSession.role === 'admin');

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.nom));
    return map;
  }, [categories]);

  const filteredArticles = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const list = articles.filter((a) => {
      const catName = (categoryNameById.get(a.categorieId) ?? '').toLowerCase();
      const matchesSearch =
        !term ||
        a.designation.toLowerCase().includes(term) ||
        a.unite.toLowerCase().includes(term) ||
        a.notes.toLowerCase().includes(term) ||
        catName.includes(term);
      const matchesCat =
        !selectedCategoryId || a.categorieId === selectedCategoryId;
      return matchesSearch && matchesCat;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.designation.localeCompare(b.designation, 'fr');
      }
      if (sortBy === 'price_asc') {
        return a.prixVente - b.prixVente;
      }
      if (sortBy === 'price_desc') {
        return b.prixVente - a.prixVente;
      }
      if (sortBy === 'margin_desc') {
        return b.prixVente - b.prixAchat - (a.prixVente - a.prixAchat);
      }
      const timeA = a.createdAt?.toMillis?.() ?? 0;
      const timeB = b.createdAt?.toMillis?.() ?? 0;
      return timeB - timeA;
    });

    return sorted;
  }, [articles, searchQuery, selectedCategoryId, sortBy, categoryNameById]);

  const summary = useMemo(() => {
    const total = articles.length;
    if (total === 0) {
      return {
        avgSellPrice: 0,
        avgMarginAmount: 0,
        lossCount: 0,
      };
    }
    let sumSell = 0;
    let sumMargin = 0;
    let lossCount = 0;
    articles.forEach((a) => {
      sumSell += a.prixVente;
      const diff = a.prixVente - a.prixAchat;
      sumMargin += diff;
      if (diff <= 0) lossCount += 1;
    });
    return {
      avgSellPrice: sumSell / total,
      avgMarginAmount: sumMargin / total,
      lossCount,
    };
  }, [articles]);

  // ============================================
  // Admin Firestore CRUD Handlers
  // ============================================
  const createCategory = async (nom: string): Promise<string | null> => {
    if (!user || !isAdmin) return null;
    const cleanNom = sanitizeString(nom, BLUEPRINT_LIMITS.CATEGORY_NOM_MAX);
    if (!cleanNom) return null;

    const path = `shops/${SHOP_ID}/categories`;
    try {
      const ref = await addDoc(collection(db, path), {
        nom: cleanNom,
        shopId: SHOP_ID,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(`Catégorie « ${cleanNom} » ajoutée`);
      return ref.id;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return null;
    }
  };

  const renameCategory = async (id: string, nom: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const cleanNom = sanitizeString(nom, BLUEPRINT_LIMITS.CATEGORY_NOM_MAX);
    if (!cleanNom) return false;

    const path = `shops/${SHOP_ID}/categories/${id}`;
    try {
      await updateDoc(doc(db, 'shops', SHOP_ID, 'categories', id), {
        nom: cleanNom,
        updatedAt: serverTimestamp(),
      });
      pushToast('Catégorie renommée');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const deleteCategory = async (id: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const used = articles.some((a) => a.categorieId === id);
    if (used) {
      pushToast('Impossible : des articles utilisent encore cette catégorie.', 'error');
      return false;
    }

    const path = `shops/${SHOP_ID}/categories/${id}`;
    try {
      await deleteDoc(doc(db, 'shops', SHOP_ID, 'categories', id));
      if (selectedCategoryId === id) setSelectedCategoryId('');
      pushToast('Catégorie supprimée');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const saveArticle = async (payload: {
    designation: string;
    categorieId: string;
    prixAchat: number;
    prixVente: number;
    unite: string;
    notes: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;

    const sanitized = {
      designation: sanitizeString(
        payload.designation,
        BLUEPRINT_LIMITS.ARTICLE_DESIGNATION_MAX
      ),
      categorieId: payload.categorieId,
      prixAchat: sanitizePrice(payload.prixAchat),
      prixVente: sanitizePrice(payload.prixVente),
      unite: sanitizeString(payload.unite, BLUEPRINT_LIMITS.ARTICLE_UNITE_MAX),
      notes: sanitizeString(payload.notes, BLUEPRINT_LIMITS.ARTICLE_NOTES_MAX),
    };

    if (editingArticle) {
      const path = `shops/${SHOP_ID}/articles/${editingArticle.id}`;
      try {
        await updateDoc(doc(db, 'shops', SHOP_ID, 'articles', editingArticle.id), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        pushToast('Article mis à jour');
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, path);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
        return false;
      }
    } else {
      const path = `shops/${SHOP_ID}/articles`;
      try {
        await addDoc(collection(db, path), {
          ...sanitized,
          shopId: SHOP_ID,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('Article ajouté au catalogue');
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, path);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
        return false;
      }
    }
  };

  const deleteArticle = async (id: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const path = `shops/${SHOP_ID}/articles/${id}`;
    try {
      await deleteDoc(doc(db, 'shops', SHOP_ID, 'articles', id));
      pushToast('Article supprimé');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const saveShopName = async (name: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const clean = sanitizeString(name, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
    if (!clean) return false;

    const path = `shops/${SHOP_ID}/settings/shop`;
    const docRef = doc(db, 'shops', SHOP_ID, 'settings', 'shop');
    try {
      if (hasShopSettings) {
        await updateDoc(docRef, {
          shopName: clean,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          shopName: clean,
          shopId: SHOP_ID,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast('Nom de la boutique mis à jour');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  // ============================================
  // Sessions & Members CRUD Handlers
  // ============================================
  const createSession = async (payload: {
    name: string;
    role: SessionRole;
    pin: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const cleanName = sanitizeString(
      payload.name,
      BLUEPRINT_LIMITS.SESSION_NAME_MAX
    );
    if (!cleanName) return false;

    const cleanPin = payload.pin.trim();
    const hasPin = cleanPin.length > 0;
    const sessionsPath = `shops/${SHOP_ID}/sessions`;

    try {
      const ref = await addDoc(collection(db, sessionsPath), {
        name: cleanName,
        role: payload.role,
        hasPin,
        shopId: SHOP_ID,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (hasPin) {
        const pinHash = await hashPin(cleanPin);
        const secretPath = `shops/${SHOP_ID}/session_secrets/${ref.id}`;
        try {
          await setDoc(doc(db, 'shops', SHOP_ID, 'session_secrets', ref.id), {
            pinHash,
            shopId: SHOP_ID,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, secretPath);
          } catch (thrown) {
            setFatalError(
              thrown instanceof Error ? thrown : new Error(String(thrown))
            );
          }
          return false;
        }
      }

      pushToast(`Session « ${cleanName} » (${payload.role}) créée`);
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, sessionsPath);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const updateSession = async (
    sessionId: string,
    payload: { name: string; role: SessionRole }
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const cleanName = sanitizeString(
      payload.name,
      BLUEPRINT_LIMITS.SESSION_NAME_MAX
    );
    if (!cleanName) return false;

    const path = `shops/${SHOP_ID}/sessions/${sessionId}`;
    try {
      await updateDoc(doc(db, 'shops', SHOP_ID, 'sessions', sessionId), {
        name: cleanName,
        role: payload.role,
        updatedAt: serverTimestamp(),
      });
      pushToast('Session mise à jour');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const deleteSession = async (sessionId: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const target = sessions.find((s) => s.id === sessionId);
    const path = `shops/${SHOP_ID}/sessions/${sessionId}`;
    try {
      await deleteDoc(doc(db, 'shops', SHOP_ID, 'sessions', sessionId));
      if (target?.hasPin) {
        const secretPath = `shops/${SHOP_ID}/session_secrets/${sessionId}`;
        try {
          await deleteDoc(doc(db, 'shops', SHOP_ID, 'session_secrets', sessionId));
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, secretPath);
          } catch (thrown) {
            setFatalError(
              thrown instanceof Error ? thrown : new Error(String(thrown))
            );
          }
        }
      }
      if (activeSessionId === sessionId) {
        updateActiveSessionId(null);
      }
      pushToast('Session supprimée');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const switchSession = async (
    session: ShopSession | null,
    pin?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!session) {
      updateActiveSessionId(null);
      return { ok: true };
    }

    if (session.role === 'admin' && googleAuthority !== 'admin') {
      return {
        ok: false,
        error: 'Ce compte Google est limité aux sessions user (lecture seule).',
      };
    }

    if (session.hasPin && googleAuthority === 'admin') {
      if (!pin) {
        return { ok: false, error: 'Code PIN requis.' };
      }
      const secretPath = `shops/${SHOP_ID}/session_secrets/${session.id}`;
      try {
        const snap = await getDoc(
          doc(db, 'shops', SHOP_ID, 'session_secrets', session.id)
        );
        if (snap.exists()) {
          const expectedHash = String(snap.data().pinHash ?? '');
          const providedHash = await hashPin(pin);
          if (expectedHash !== providedHash) {
            return { ok: false, error: 'Code PIN incorrect.' };
          }
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, secretPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
        return { ok: false, error: 'Impossible de vérifier le code PIN.' };
      }
    }

    updateActiveSessionId(session.id);
    pushToast(`Session active : ${session.name} (${session.role})`);
    return { ok: true };
  };

  const addMember = async (payload: {
    email: string;
    role: MemberRole;
    label: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const cleanEmail = normalizeEmail(payload.email);
    if (!isValidEmail(cleanEmail)) return false;

    const memberId = emailToMemberId(cleanEmail);
    const path = `boutique_members/${memberId}`;
    try {
      await setDoc(doc(db, 'boutique_members', memberId), {
        email: cleanEmail,
        role: payload.role,
        label: sanitizeString(payload.label, BLUEPRINT_LIMITS.MEMBER_LABEL_MAX),
        addedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(`Compte ${cleanEmail} autorisé`);
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const updateMemberRole = async (
    memberId: string,
    role: MemberRole
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const path = `boutique_members/${memberId}`;
    try {
      await updateDoc(doc(db, 'boutique_members', memberId), {
        role,
        updatedAt: serverTimestamp(),
      });
      pushToast('Rôle mis à jour');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  const removeMember = async (memberId: string): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const path = `boutique_members/${memberId}`;
    try {
      await deleteDoc(doc(db, 'boutique_members', memberId));
      pushToast('Accès retiré');
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
      return false;
    }
  };

  // ============================================
  // Render States
  // ============================================
  if (!authReady || (user && !roleReady)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-[#121B4F] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Vérification de votre accès...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  if (googleAuthority === 'none') {
    return <AccessDeniedView userEmail={user.email} />;
  }

  const activeSessionLabel = activeSession
    ? `${activeSession.name} (${activeSession.role})`
    : isAdmin
    ? 'admin (tous droits)'
    : 'user (lecture seule)';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar Contract: Brand | Nav Links | Primary Action */}
      <header className="bg-[#121B4F] text-white sticky top-0 z-30 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#catalogue"
            onClick={(e) => {
              e.preventDefault();
              setSearchQuery('');
              setSelectedCategoryId('');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 min-w-0"
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 32 32"
              fill="none"
              className="shrink-0"
              aria-hidden="true"
            >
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
            <span className="text-sm sm:text-base font-semibold tracking-tight text-white truncate max-w-[160px] sm:max-w-[240px]">
              {shopName}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            <a
              href="#catalogue"
              onClick={(e) => {
                e.preventDefault();
                setSearchQuery('');
                setSelectedCategoryId('');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Catalogue
            </a>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setCategoriesModalOpen(true)}
                  className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Catégories
                </button>
                <button
                  type="button"
                  onClick={() => setSessionsModalOpen(true)}
                  className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sessions
                </button>
                <button
                  type="button"
                  onClick={() => setShopModalOpen(true)}
                  className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Boutique
                </button>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingArticle(null);
                  setArticleModalOpen(true);
                }}
                className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-[#F5B51B] text-[#121B4F] text-xs sm:text-sm font-semibold hover:bg-[#e3a615] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Nouvel article</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => signOutUser()}
              title={`Déconnecter (${user.email ?? 'compte'})`}
              aria-label="Se déconnecter"
              className="min-h-[40px] min-w-[40px] px-2.5 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={isAdmin ? 'hidden lg:inline' : 'inline'}>
                Déconnexion
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Page Heading + Session Switcher + Mobile Admin Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight text-balance">
              Grille des prix & articles
            </h1>
            <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-800">
                Session : {activeSessionLabel}
              </span>
              {sessions.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setSwitcherModalOpen(true)}
                    className="font-semibold text-[#121B4F] hover:underline cursor-pointer"
                  >
                    Changer de session
                  </button>
                </>
              )}
            </p>
          </div>

          {isAdmin && (
            <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoriesModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Catégories
              </button>
              <button
                type="button"
                onClick={() => setSessionsModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Sessions
              </button>
              <button
                type="button"
                onClick={() => setShopModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Store className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Boutique
              </button>
            </div>
          )}
        </div>

        {/* Summary Strip */}
        <section
          aria-label="Résumé du catalogue"
          className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
        >
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-slate-500">Articles enregistrés</p>
            <p className="mt-1 text-xl font-semibold text-slate-900 font-num">
              {articles.length}
            </p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4 border-l border-slate-200 lg:border-l-0">
            <p className="text-xs font-medium text-slate-500">Catégories</p>
            <p className="mt-1 text-xl font-semibold text-slate-900 font-num">
              {categories.length}
            </p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-slate-500">Prix de vente moyen</p>
            <p className="mt-1 text-xl font-semibold text-[#121B4F] font-num">
              {formatFCFA(Math.round(summary.avgSellPrice))}
            </p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4 border-l border-slate-200 lg:border-l-0">
            <p className="text-xs font-medium text-slate-500">
              {summary.lossCount > 0 ? 'Marges à vérifier' : 'Marge moyenne'}
            </p>
            {summary.lossCount > 0 ? (
              <p className="mt-1 text-xl font-semibold text-amber-700 font-num inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {summary.lossCount} article{summary.lossCount > 1 ? 's' : ''}
              </p>
            ) : (
              <p className="mt-1 text-xl font-semibold text-emerald-700 font-num">
                {summary.avgMarginAmount > 0 ? '+' : ''}
                {formatFCFA(Math.round(summary.avgMarginAmount))}
              </p>
            )}
          </div>
        </section>

        {/* Search, Sort & Category Filter Bar */}
        <section className="space-y-3" aria-label="Recherche et filtres">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un article, une unité ou une note..."
                aria-label="Rechercher un article"
                className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="sm:w-56 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Trier les articles"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#121B4F]/20 focus:border-[#121B4F]"
              >
                <option value="recent">Plus récents</option>
                <option value="name_asc">Nom (A à Z)</option>
                <option value="price_asc">Prix de vente croissant</option>
                <option value="price_desc">Prix de vente décroissant</option>
                <option value="margin_desc">Meilleure marge</option>
              </select>
            </div>
          </div>

          {categories.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="group"
              aria-label="Filtrer par catégorie"
            >
              <button
                type="button"
                onClick={() => setSelectedCategoryId('')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategoryId === ''
                    ? 'bg-[#121B4F] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Toutes ({articles.length})
              </button>
              {categories.map((cat) => {
                const count = articles.filter((a) => a.categorieId === cat.id).length;
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(active ? '' : cat.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#121B4F] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.nom} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Results Counter */}
        {!dataLoading && articles.length > 0 && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-num">
              {filteredArticles.length === articles.length
                ? `${articles.length} article${articles.length > 1 ? 's' : ''}`
                : `${filteredArticles.length} sur ${articles.length} article${
                    articles.length > 1 ? 's' : ''
                  }`}
            </span>
            {(searchQuery || selectedCategoryId) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategoryId('');
                }}
                className="font-medium text-[#121B4F] hover:underline cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}

        {/* Loading Skeleton */}
        {dataLoading && (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {[1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="px-5 py-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-28 bg-slate-100 rounded" />
                </div>
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded hidden sm:block" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!dataLoading && articles.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">
              {isAdmin
                ? 'Votre catalogue est encore vide'
                : 'Aucun article disponible pour le moment'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
              {isAdmin
                ? "Ajoutez vos premiers articles avec leur prix d'achat et leur prix de vente. Ils seront aussitôt visibles sur toutes vos sessions."
                : "L'administrateur n'a pas encore ajouté d'articles à consulter."}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingArticle(null);
                  setArticleModalOpen(true);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#121B4F] text-white text-sm font-semibold hover:bg-[#1a2666] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Ajouter un premier article
              </button>
            )}
          </div>
        )}

        {/* No Results State */}
        {!dataLoading && articles.length > 0 && filteredArticles.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              Aucun article ne correspond à votre recherche
            </p>
            <p className="text-xs text-slate-500 mb-5">
              Essayez un autre mot-clé ou affichez toutes les catégories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryId('');
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Tout afficher
            </button>
          </div>
        )}

        {/* Desktop Data Table */}
        {!dataLoading && filteredArticles.length > 0 && (
          <>
            <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-5">Désignation</th>
                    <th className="py-3 px-4">Catégorie</th>
                    <th className="py-3 px-4 text-right">Prix d'achat</th>
                    <th className="py-3 px-4 text-right">Prix de vente</th>
                    <th className="py-3 px-4 text-right">Marge</th>
                    {isAdmin && <th className="py-3 px-5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredArticles.map((article) => {
                    const catName =
                      categoryNameById.get(article.categorieId) ?? 'Sans catégorie';
                    const margin = calculerMarge(article.prixAchat, article.prixVente);

                    return (
                      <tr
                        key={article.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-5 max-w-xs">
                          <div className="font-medium text-slate-900 truncate">
                            {article.designation}
                          </div>
                          {(article.unite || article.notes) && (
                            <div className="text-xs text-slate-500 mt-0.5 truncate">
                              {article.unite && <span>{article.unite}</span>}
                              {article.unite && article.notes && (
                                <span aria-hidden="true"> · </span>
                              )}
                              {article.notes && <span>{article.notes}</span>}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          {catName}
                        </td>
                        <td className="py-3.5 px-4 text-right font-num text-slate-600 whitespace-nowrap">
                          {formatFCFA(article.prixAchat)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-num font-semibold text-[#121B4F] whitespace-nowrap">
                          {formatFCFA(article.prixVente)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-num whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-end gap-1 font-medium ${
                              margin.status === 'positive'
                                ? 'text-emerald-700'
                                : margin.status === 'negative'
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}
                          >
                            {margin.status === 'positive' ? (
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : margin.status === 'negative' ? (
                              <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {margin.montant > 0 ? '+' : ''}
                              {formatFCFA(margin.montant)}
                            </span>
                            {margin.pourcentage !== null && (
                              <span className="text-xs opacity-75">
                                ({margin.pourcentage > 0 ? '+' : ''}
                                {margin.pourcentage.toFixed(0)} %)
                              </span>
                            )}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingArticle(article);
                                  setArticleModalOpen(true);
                                }}
                                aria-label={`Modifier ${article.designation}`}
                                title="Modifier"
                                className="w-9 h-9 rounded-lg text-slate-500 hover:text-[#121B4F] hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(article)}
                                aria-label={`Supprimer ${article.designation}`}
                                title="Supprimer"
                                className="w-9 h-9 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {filteredArticles.map((article) => {
                const catName =
                  categoryNameById.get(article.categorieId) ?? 'Sans catégorie';
                const margin = calculerMarge(article.prixAchat, article.prixVente);

                return (
                  <article
                    key={article.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base font-semibold text-slate-900 leading-snug">
                          {article.designation}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span>{catName}</span>
                          {article.unite && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{article.unite}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          Prix de vente
                        </p>
                        <p className="text-base font-bold text-[#121B4F] font-num">
                          {formatFCFA(article.prixVente)}
                        </p>
                      </div>
                    </div>

                    {article.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {article.notes}
                      </p>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="text-xs space-y-0.5 font-num">
                        <p className="text-slate-500">
                          Achat :{' '}
                          <span className="text-slate-800 font-medium">
                            {formatFCFA(article.prixAchat)}
                          </span>
                        </p>
                        <p
                          className={`font-medium inline-flex items-center gap-1 ${
                            margin.status === 'positive'
                              ? 'text-emerald-700'
                              : margin.status === 'negative'
                              ? 'text-red-600'
                              : 'text-amber-700'
                          }`}
                        >
                          <span>
                            Marge : {margin.montant > 0 ? '+' : ''}
                            {formatFCFA(margin.montant)}
                          </span>
                          {margin.pourcentage !== null && (
                            <span>
                              ({margin.pourcentage > 0 ? '+' : ''}
                              {margin.pourcentage.toFixed(0)} %)
                            </span>
                          )}
                        </p>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingArticle(article);
                              setArticleModalOpen(true);
                            }}
                            aria-label={`Modifier ${article.designation}`}
                            className="w-11 h-11 rounded-lg border border-slate-200 text-slate-600 hover:text-[#121B4F] hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(article)}
                            aria-label={`Supprimer ${article.designation}`}
                            className="w-11 h-11 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{shopName}</span>
          <span>
            Session : {activeSessionLabel} · Tarifs en FCFA
          </span>
        </div>
      </footer>

      {/* Admin Modals */}
      {isAdmin && (
        <>
          <ArticleModal
            isOpen={articleModalOpen}
            article={editingArticle}
            categories={categories}
            onClose={() => {
              setArticleModalOpen(false);
              setEditingArticle(null);
            }}
            onSave={saveArticle}
            onCreateCategoryInline={createCategory}
          />

          <CategoriesModal
            isOpen={categoriesModalOpen}
            categories={categories}
            articles={articles}
            onClose={() => setCategoriesModalOpen(false)}
            onAdd={async (nom) => (await createCategory(nom)) !== null}
            onRename={renameCategory}
            onDelete={deleteCategory}
          />

          <DeleteModal
            article={deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={deleteArticle}
          />

          <ShopSettingsModal
            isOpen={shopModalOpen}
            currentName={shopName}
            onClose={() => setShopModalOpen(false)}
            onSave={saveShopName}
          />

          <SessionsModal
            isOpen={sessionsModalOpen}
            sessions={sessions}
            activeSessionId={activeSessionId}
            members={members}
            onClose={() => setSessionsModalOpen(false)}
            onCreateSession={createSession}
            onUpdateSession={updateSession}
            onDeleteSession={deleteSession}
            onSelectSession={(session) => {
              void switchSession(session);
            }}
            onAddMember={addMember}
            onUpdateMemberRole={updateMemberRole}
            onRemoveMember={removeMember}
          />
        </>
      )}

      <SessionSwitcherModal
        isOpen={switcherModalOpen}
        sessions={sessions}
        activeSessionId={activeSessionId}
        googleAuthority={googleAuthority}
        onClose={() => setSwitcherModalOpen(false)}
        onSwitchSession={switchSession}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-80 z-50 space-y-2 pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto px-4 py-3 rounded-lg border text-sm font-medium shadow-sm ${
                toast.type === 'error'
                  ? 'bg-red-600 border-red-700 text-white'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
