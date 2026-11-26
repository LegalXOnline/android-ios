import { api } from './api';

/**
 * The client's own account area.
 *
 * Orders, saved advocates, saved reading and support. Every one of these
 * screens shipped as a permanent empty state because nothing existed behind
 * them; these are the endpoints added for exactly that.
 */

// ── Orders ───────────────────────────────────────────────────────────────────

export type OrderType = 'Documentation' | 'Verification' | 'Lawyer Consultation' | 'LX Coins';
export type OrderStatus = 'Completed' | 'Pending' | 'Cancelled' | 'Refunded';

export interface AccountOrder {
  id: string;
  orderType: OrderType;
  serviceTitle: string;
  date: string;
  amount: number;
  status: OrderStatus;
  lawyerName?: string;
  paymentMethod?: string;
}

export async function getOrders(): Promise<AccountOrder[]> {
  const { orders } = await api<{ orders: AccountOrder[] }>('/api/account/orders');
  return orders;
}

// ── Saved advocates ──────────────────────────────────────────────────────────

export interface SavedLawyer {
  slug: string;
  name: string;
  avatarUrl: string | null;
  primarySpec: string;
  experience: number;
  rating: number;
  reviewCount: number;
  location: string;
  languages: string[];
  verified: boolean;
  fees: { chat: number; voice: number; video: number };
  savedAt: string | null;
}

export async function getSavedLawyers(): Promise<SavedLawyer[]> {
  const { lawyers } = await api<{ lawyers: SavedLawyer[] }>('/api/account/saved-lawyers');
  return lawyers;
}

export async function saveLawyer(lawyerId: string): Promise<void> {
  await api('/api/account/saved-lawyers', { method: 'POST', body: { lawyerId } });
}

export async function unsaveLawyer(lawyerId: string): Promise<void> {
  await api(`/api/account/saved-lawyers/${lawyerId}`, { method: 'DELETE' });
}

// ── Saved reading ────────────────────────────────────────────────────────────

export type ArticleKind = 'knowledge' | 'short';

export interface SavedArticle {
  kind: ArticleKind;
  slug: string;
  title: string;
  category: string | null;
  teaser: string;
  publishedAt: string | null;
  savedAt: string;
}

export async function getSavedArticles(): Promise<SavedArticle[]> {
  const { articles } = await api<{ articles: SavedArticle[] }>('/api/account/saved-articles');
  return articles;
}

export async function saveArticle(kind: ArticleKind, slug: string): Promise<void> {
  await api('/api/account/saved-articles', { method: 'POST', body: { kind, slug } });
}

export async function unsaveArticle(kind: ArticleKind, slug: string): Promise<void> {
  await api(`/api/account/saved-articles/${kind}/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

// ── Support ──────────────────────────────────────────────────────────────────

export type TicketCategory =
  | 'Payments' | 'Documents' | 'Verification' | 'Consultation' | 'Account' | 'Other';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Payments', 'Documents', 'Verification', 'Consultation', 'Account', 'Other',
];

export interface TicketMessage {
  sender: 'User' | 'Support';
  text: string;
  time: string;
}

export interface SupportTicket {
  id: string;
  category: TicketCategory;
  subject: string;
  description: string;
  date: string;
  status: TicketStatus;
  messages: TicketMessage[];
}

export async function getTickets(): Promise<SupportTicket[]> {
  const { tickets } = await api<{ tickets: SupportTicket[] }>('/api/account/support');
  return tickets;
}

export async function openTicket(input: {
  category: TicketCategory;
  subject: string;
  description: string;
}): Promise<{ ticketId: string }> {
  return api<{ ticketId: string }>('/api/account/support', { method: 'POST', body: input });
}

export async function replyToTicket(ticketId: string, body: string): Promise<TicketMessage> {
  const res = await api<{ message: TicketMessage }>(
    `/api/account/support/${ticketId}/messages`,
    { method: 'POST', body: { body } },
  );
  return res.message;
}
