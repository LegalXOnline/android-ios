
import type { WalletBuckets } from '@features/profile/walletText';

import { api } from './api';
import { uploadMultipart } from './upload';

/**
 * Wallet balance.
 *
 * One total to show and spend, kept by the backend in three buckets: purchased,
 * welcome and bonus. The two kinds of credit expire; purchased coins do not.
 */
export interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  /** Rupees, as the ledger stores them. */
  amount: number;
  balance_after: number;
  reference_type: string | null;
  note: string | null;
  created_at: string;
}

export interface WalletSummary {
  freeCreditPaise: number;
  walletPaise: number;
  spendablePaise: number;
  /** Absent from a server that does not keep them apart yet. */
  buckets?: WalletBuckets;
  /** Newest first, up to 50. The server has always sent these. */
  transactions: WalletTransaction[];
  testMode?: boolean;
}

export async function getWalletBalance(): Promise<WalletSummary> {
  return api<WalletSummary>('/api/wallet');
}

/** LX coins are rupees — one coin, one rupee. */
export function toCoins(paise: number): number {
  return Math.floor(paise / 100);
}

/**
 * The account record behind the profile screen.
 *
 * /api/auth/me carries only what the session needs, so phone and photo come
 * from here. avatarUrl is a signed link valid for an hour, not a stored path.
 */
export interface ClientProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
}

export async function getProfile(): Promise<ClientProfile> {
  const data = await api<{ profile: ClientProfile }>('/api/profile');
  return data.profile;
}

export async function updateProfile(
  input: Partial<Pick<ClientProfile, 'firstName' | 'lastName' | 'phone'>>,
): Promise<ClientProfile> {
  const data = await api<{ profile: ClientProfile }>('/api/profile', {
    method: 'PATCH',
    body: input,
  });
  return data.profile;
}

/**
 * Uploads a profile photo.
 *
 * Not routed through api(): that helper sets a JSON content type, and
 * multipart needs the runtime to write its own boundary.
 */
export async function uploadProfilePhoto(file: {
  uri: string;
  name: string;
  type: string;
}): Promise<string | null> {
  const { avatarUrl } = await uploadMultipart<{ avatarUrl: string | null }>(
    '/api/profile/photo',
    file,
    'Could not upload that photo.',
  );
  return avatarUrl;
}

/**
 * In-app notifications for the signed-in account.
 *
 * The same rows the website's bell reads — scoped to the caller by the
 * endpoint, not by a filter sent from here.
 */
export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  /** Same shape as a push payload's data: orderId, screen and so on. */
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export async function getNotifications(): Promise<AppNotification[]> {
  const data = await api<{ notifications: AppNotification[] }>('/api/notifications?pageSize=50');
  return data.notifications ?? [];
}

export function markNotificationRead(id: string) {
  return api(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return api('/api/notifications/read-all', { method: 'PATCH' });
}
