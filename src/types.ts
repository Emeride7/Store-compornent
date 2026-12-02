import type { Timestamp } from 'firebase/firestore';

export const SHOP_ID = 'main';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'edjivoessoun@gmail.com';
export const DEFAULT_SHOP_NAME = 'ETS SEMASSA & Fils';

export const BLUEPRINT_LIMITS = {
  CATEGORY_NOM_MIN: 1,
  CATEGORY_NOM_MAX: 50,
  ARTICLE_DESIGNATION_MIN: 1,
  ARTICLE_DESIGNATION_MAX: 120,
  ARTICLE_UNITE_MAX: 30,
  ARTICLE_NOTES_MAX: 240,
  SHOP_NAME_MIN: 1,
  SHOP_NAME_MAX: 80,
  SESSION_NAME_MIN: 1,
  SESSION_NAME_MAX: 50,
  PIN_MIN: 4,
  PIN_MAX: 12,
  EMAIL_MIN: 3,
  EMAIL_MAX: 120,
  MEMBER_LABEL_MAX: 60,
  MAX_PRICE: 1000000000,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_PATTERN: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
} as const;

export type MemberRole = 'admin' | 'reader';
export type SessionRole = 'user' | 'admin';
export type EffectiveRole = 'admin' | 'reader' | 'none';

export interface BoutiqueMember {
  id: string;
  email: string;
  role: MemberRole;
  label: string;
  addedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ShopSession {
  id: string;
  name: string;
  role: SessionRole;
  hasPin: boolean;
  shopId: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Category {
  id: string;
  nom: string;
  shopId: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Article {
  id: string;
  designation: string;
  categorieId: string;
  prixAchat: number;
  prixVente: number;
  unite: string;
  notes: string;
  shopId: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ShopSettings {
  shopName: string;
  shopId: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type SortOption =
  | 'recent'
  | 'name_asc'
  | 'price_asc'
  | 'price_desc'
  | 'margin_desc';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}
