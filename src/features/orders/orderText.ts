/** Words and formats for a document order. No imports, so it runs under node --test. */

export function rupees(paise: number | null | undefined): string {
  if (paise == null) return '—';
  const whole = paise % 100 === 0;
  return `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** What an order costs in all. The note is null where no platform fee is charged. */
export function orderCost(pricePaise: number, platformFeePaise: number): { totalPaise: number; feeNote: string | null } {
  return {
    totalPaise: pricePaise + platformFeePaise,
    feeNote: platformFeePaise > 0 ? `Platform fee ${rupees(platformFeePaise)} is non-refundable, even if the order is cancelled` : null,
  };
}

export type Tone = 'info' | 'warning' | 'success' | 'danger';

export function statusText(status: string, openOffer: boolean): { label: string; tone: Tone; hint: string } {
  switch (status) {
    case 'new':
      return openOffer
        ? { label: 'Finding a lawyer', tone: 'warning', hint: 'Your lawyer did not take it, so it is open to other verified lawyers. If one charges more, we ask you first. If nobody takes it, you are refunded.' }
        : { label: 'Waiting for lawyer', tone: 'warning', hint: 'The lawyer has not accepted it yet. You can still cancel.' };
    case 'accepted':
      return { label: 'Accepted', tone: 'info', hint: 'Your lawyer has taken up the order.' };
    case 'in_progress':
      return { label: 'In progress', tone: 'info', hint: 'Your document is being prepared.' };
    case 'awaiting_client':
      return { label: 'Needs your input', tone: 'warning', hint: 'Your lawyer is waiting for information from you.' };
    case 'delivered':
      return { label: 'Delivered', tone: 'success', hint: 'Your document is ready to download.' };
    case 'completed':
      return { label: 'Completed', tone: 'success', hint: 'This order is complete.' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'danger', hint: 'This order was cancelled. Any refund is shown below.' };
    case 'refunded':
      return { label: 'Refunded', tone: 'danger', hint: 'This order was refunded.' };
    default:
      return { label: status, tone: 'info', hint: '' };
  }
}

/** Only before a lawyer accepts. The server enforces the same rule. */
export const canCancel = (status: string): boolean => status === 'new';

/** Once delivered, and still while a revision is being worked on. */
export const canDownload = (status: string): boolean =>
  ['in_progress', 'awaiting_client', 'delivered', 'completed'].includes(status);

/** Newest version first, each with its files. */
export function groupVersions<T extends { version: number }>(files: readonly T[]): { version: number; files: T[] }[] {
  const byVersion = new Map<number, T[]>();
  for (const f of files) byVersion.set(f.version, [...(byVersion.get(f.version) ?? []), f]);
  return [...byVersion].map(([version, list]) => ({ version, files: list })).sort((a, b) => b.version - a.version);
}

/** The least a client writes when asking for a change. The server checks it too. */
export const MIN_REVISION_NOTE = 5;
export const canAskRevision = (note: string): boolean => note.trim().length >= MIN_REVISION_NOTE;

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function shortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

const ACRONYMS = new Set(['gst', 'msme', 'dpiit', 'pan', 'fir', 'nda', 'poa', 'llp', 'itr', 'rti']);

/** "gst-registration" -> "GST Registration", for when the catalogue has not loaded. */
export function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** The catalogue sends "LEGAL SERVICE"; capitals are slower to read and shout from every card. */
export function tagText(tag: string): string {
  return tag.charAt(0).toUpperCase() + tag.slice(1).toLowerCase();
}

/** The path every order takes. Cancelled and refunded orders have left it. */
export const ORDER_STEPS = ['Placed', 'Accepted', 'In progress', 'Delivered', 'Complete'] as const;

/** Index of the step an order is on, or null when it is off the path. */
export function orderStep(status: string): number | null {
  const at = { new: 0, accepted: 1, in_progress: 2, awaiting_client: 2, delivered: 3, completed: 4 };
  return at[status as keyof typeof at] ?? null;
}

/** An idempotency key in uuid v4 shape. Uniqueness is what matters, not secrecy. */
export function newRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

export interface CatalogueNumbers {
  priceLine: string;
  priceNumeric: number;
  fromPriceRupees?: number | null;
  lawyerCount?: number | null;
}

/** The catalogue price is now whatever the lawyers ask, not the old package price. */
export function withLawyerPrice<T extends CatalogueNumbers>(s: T): T {
  if (s.fromPriceRupees != null) {
    return { ...s, priceLine: `From ₹${s.fromPriceRupees.toLocaleString('en-IN')}`, priceNumeric: s.fromPriceRupees };
  }
  return { ...s, priceLine: s.lawyerCount === 0 ? 'No lawyer yet' : 'See lawyer prices', priceNumeric: 0 };
}
