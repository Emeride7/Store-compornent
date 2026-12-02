import { BLUEPRINT_LIMITS, SHOP_ID } from '../types';

export function formatFCFA(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0 FCFA';
  }
  return (
    value.toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }) + ' FCFA'
  );
}

export interface MarginDetails {
  montant: number;
  pourcentage: number | null;
  status: 'positive' | 'zero' | 'negative';
}

export function calculerMarge(prixAchat: number, prixVente: number): MarginDetails {
  const pa = Number.isFinite(prixAchat) ? prixAchat : 0;
  const pv = Number.isFinite(prixVente) ? prixVente : 0;
  const montant = pv - pa;
  const pourcentage = pa > 0 ? (montant / pa) * 100 : null;
  const status: MarginDetails['status'] =
    montant > 0 ? 'positive' : montant < 0 ? 'negative' : 'zero';

  return { montant, pourcentage, status };
}

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizePrice(value: string | number): number {
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(Math.round(parsed * 100) / 100, BLUEPRINT_LIMITS.MAX_PRICE);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);
}

export function emailToMemberId(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
}

export function isValidEmail(email: string): boolean {
  const clean = normalizeEmail(email);
  return (
    clean.length >= BLUEPRINT_LIMITS.EMAIL_MIN &&
    clean.length <= BLUEPRINT_LIMITS.EMAIL_MAX &&
    BLUEPRINT_LIMITS.EMAIL_PATTERN.test(clean)
  );
}

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`boutique:${SHOP_ID}:${pin.trim()}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
