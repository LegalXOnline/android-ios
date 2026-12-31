/** Words and small calculations for the Order Room. No imports, so it runs under node --test. */

import type { Tone } from './orderText';

/** The least a client has to write when declining. The server checks it too. */
export const MIN_DECLINE_REASON = 10;
export const canDecline = (reason: string): boolean => reason.trim().length >= MIN_DECLINE_REASON;

export function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Whole seconds until `endsAt`, never below zero. Both are this phone's clock. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/**
 * Chat rows in the server's order, each once. A sent message comes back before
 * the poll has delivered what the lawyer wrote just ahead of it, so appending
 * would show the two the wrong way round.
 */
export function mergeBySeq<T extends { id: string; seq: number }>(have: T[], incoming: T[]): T[] {
  const seen = new Set(have.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...have, ...added].sort((a, b) => a.seq - b.seq) : have;
}

/**
 * Whether the voice token should be renewed now. The server mints a token good
 * for a fixed window; renewing a minute before it lapses keeps a live call
 * from being dropped without rejoining.
 */
export function shouldRenewToken(
  tokenExpiresAt: number,
  now: number,
  leadSeconds = 60,
): boolean {
  return now >= tokenExpiresAt - leadSeconds * 1000;
}

/** Only a quote can be paid or declined; the rest are already settled. */
export const canPayAddon = (status: string): boolean => status === 'quoted';

export function addonStatusText(status: string): { label: string; tone: Tone } {
  switch (status) {
    case 'quoted':
      return { label: 'Waiting for your answer', tone: 'warning' };
    case 'paid':
      return { label: 'Paid', tone: 'success' };
    case 'declined':
      return { label: 'Declined', tone: 'danger' };
    case 'cancelled':
      return { label: 'Withdrawn', tone: 'info' };
    default:
      return { label: status, tone: 'info' };
  }
}

export function revisionStatusText(status: string): { label: string; tone: Tone } {
  switch (status) {
    case 'extra_requested':
    case 'open':
      return { label: 'Awaiting lawyer', tone: 'warning' };
    case 'replied':
      return { label: 'Lawyer replied', tone: 'info' };
    case 'in_review':
      return { label: 'With admin', tone: 'warning' };
    case 'resolved':
      return { label: 'Resolved', tone: 'success' };
    default:
      return { label: status, tone: 'info' };
  }
}

/** How a revision's outcome reads once an admin or the lawyer has closed it. */
export function revisionOutcomeText(outcome: string | null | undefined): string | null {
  switch (outcome) {
    case 'redelivered':
      return 'A corrected document was delivered.';
    case 'approved':
      return 'An admin found the document correct.';
    case 'free_revision':
      return 'An admin ordered a free correction.';
    case 'refund':
      return 'An admin ordered a refund.';
    case 'superseded':
      return 'Replaced by a newer request.';
    case 'refused':
      return 'Your lawyer did not take up this revision.';
    case 'closed':
      return 'Closed.';
    default:
      return null;
  }
}

/** What asking for a change will do now. */
export function revisionsLeftText(left: number, max: number): string {
  return left > 0
    ? `${left} of ${max} free revisions left.`
    : `You have used your ${max} free revisions. For another, your lawyer can do it free or send you a price, up to your order price.`;
}

/** Where a further revision stands, while it is being settled. */
export function furtherRevisionText(quoteStatus: string | undefined): string {
  if (quoteStatus === 'quoted') return 'Your lawyer has sent a price for this revision. Work starts once you accept and pay.';
  if (quoteStatus === 'declined') return 'You declined the price. Your lawyer can still do it free, or refuse it.';
  return 'Your lawyer will either do it free or send you a price.';
}
