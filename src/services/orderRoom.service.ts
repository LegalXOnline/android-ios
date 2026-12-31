import { api } from './api';
import { openCheckout } from './payment.service';
import { uploadMultipart } from './upload';
import type { UploadFile } from './upload';

/**
 * The Order Room: chat, documents, voice call, add-ons and the client's
 * decisions on a delivered document (backend routes/orderRoom.ts +
 * the order steps in routes/orders.ts).
 *
 * Every rule lives on the server. The room's `actions` block says which
 * buttons the client may show right now; the screens read that rather than
 * re-deriving the rules, so the app and the server never disagree.
 */

export type RoomRole = 'client' | 'lawyer' | 'admin';
export type RevisionStatus = 'extra_requested' | 'open' | 'replied' | 'in_review' | 'resolved';
export type AddonStatus = 'quoted' | 'paid' | 'declined' | 'cancelled';
export type PayMethod = 'coins' | 'razorpay';

export interface Revision {
  id: string;
  status: RevisionStatus;
  orderedByAdmin: boolean;
  note: string | null;
  reply: string | null;
  documentCorrect: boolean | null;
  repliedAt: string | null;
  reviewNote: string | null;
  outcome: string | null;
  decisionNote: string | null;
  createdAt: string;
}

/** What the client is allowed to do in the room at this moment. */
export interface RoomActions {
  approve: boolean;
  requestRevision: boolean;
  requestReview: boolean;
  payAddon: boolean;
}

export interface RoomCall {
  available: boolean;
  remainingSeconds: number;
  call: {
    id: string;
    status: 'ringing' | 'active';
    startedByMe: boolean;
    startedAt: string | null;
    expiresAt: string | null;
  } | null;
}

export interface RoomState {
  orderId: string;
  orderStatus: string;
  role: RoomRole;
  readOnly: boolean;
  awaitingLawyer: boolean;
  underReview: boolean;
  chat: { lastReadSeq: number; otherLastReadSeq: number; unread: number };
  call: RoomCall;
  openAddons: number;
  revisionsUsed: number;
  maxRevisions: number;
  /** Absent from a server that stops at the free ones. */
  freeRevisionsLeft?: number;
  /** One asked for past the free ones, until the lawyer and client have settled it. */
  furtherRevision?: { id: string; note: string | null; maxPaise: number; quote: Addon | null } | null;
  revisions: Revision[];
  actions: RoomActions;
}

export function getRoom(orderId: string): Promise<{ room: RoomState }> {
  return api<{ room: RoomState }>(`/api/orders/${encodeURIComponent(orderId)}/room`);
}

// ── Chat ─────────────────────────────────────────────────────────────────────

export interface RoomMessage {
  id: string;
  seq: number;
  mine: boolean;
  senderRole: RoomRole;
  body: string | null;
  maskCategories: string[];
  attachment: { name: string; mime: string; url: string | null } | null;
  createdAt: string;
}

export interface MessagesPage {
  messages: RoomMessage[];
  hasMore: boolean;
  lastReadSeq: number;
  otherLastReadSeq: number;
  unread: number;
  readOnly: boolean;
}

/**
 * A page of chat. With no cursor it returns the newest messages, oldest first.
 * `after` fetches only what is newer than a seq (for polling); `before`
 * fetches the page older than a seq (for "load earlier"). seq values are not
 * consecutive, so the app compares them, never counts on them.
 */
export function getMessages(
  orderId: string,
  cursor?: { after?: number; before?: number; limit?: number },
): Promise<MessagesPage> {
  const q = new URLSearchParams();
  if (cursor?.after !== undefined) q.set('after', String(cursor.after));
  if (cursor?.before !== undefined) q.set('before', String(cursor.before));
  if (cursor?.limit !== undefined) q.set('limit', String(cursor.limit));
  const qs = q.toString();
  return api<MessagesPage>(
    `/api/orders/${encodeURIComponent(orderId)}/messages${qs ? `?${qs}` : ''}`,
  );
}

export interface SendResult {
  message: RoomMessage;
  warning: string | null;
  flagged: boolean;
}

/**
 * Sends a line, a file, or both. `clientMessageId` is made once per message
 * and reused on a retry, so a reply lost on the way back cannot post twice.
 */
export function sendMessage(
  orderId: string,
  body: { content?: string; fileId?: string; clientMessageId: string },
): Promise<SendResult> {
  return api<SendResult>(`/api/orders/${encodeURIComponent(orderId)}/messages`, {
    method: 'POST',
    body,
  });
}

export function markRead(orderId: string, seq: number): Promise<{ lastReadSeq: number }> {
  return api<{ lastReadSeq: number }>(
    `/api/orders/${encodeURIComponent(orderId)}/messages/read`,
    { method: 'POST', body: { seq } },
  );
}

export interface UploadedFile {
  fileId: string;
  name: string;
  mime: string;
  size: number;
}

/** PDF, JPG or PNG up to 15 MB. Returns a fileId to attach to a message. */
export function uploadAttachment(orderId: string, file: UploadFile): Promise<UploadedFile> {
  return uploadMultipart<UploadedFile>(
    `/api/orders/${encodeURIComponent(orderId)}/attachment`,
    file,
    'Could not upload that file. Please try again.',
  );
}

// ── Voice call ─────────────────────────────────────────────────────────────

export interface CallToken {
  callId: string;
  channel: string;
  agoraAppId: string;
  uid: number;
  token: string;
  tokenExpiresInSeconds: number;
  status: 'ringing' | 'active';
  startedAt: string | null;
  expiresAt: string | null;
  remainingSeconds: number;
}

/**
 * With `callId` it joins or renews that call and nothing else: CALL_ENDED if it
 * is over. Without one it starts a call and rings the lawyer, so only a tap on
 * "Voice call" may omit it.
 */
export function callToken(orderId: string, callId?: string): Promise<CallToken> {
  return api<CallToken>(`/api/orders/${encodeURIComponent(orderId)}/call/token`, {
    method: 'POST',
    body: callId ? { callId } : {},
  });
}

export interface CallState {
  remainingSeconds: number;
  call: {
    id: string;
    status: 'ringing' | 'active';
    startedByMe: boolean;
    startedAt: string | null;
    expiresAt: string | null;
  } | null;
}

export function getCall(orderId: string): Promise<CallState> {
  return api<CallState>(`/api/orders/${encodeURIComponent(orderId)}/call`);
}

export function endCall(
  orderId: string,
  callId: string,
): Promise<{ ok: boolean; durationSeconds: number }> {
  return api<{ ok: boolean; durationSeconds: number }>(
    `/api/orders/${encodeURIComponent(orderId)}/call/${encodeURIComponent(callId)}/end`,
    { method: 'POST', body: {} },
  );
}

// ── Add-ons ──────────────────────────────────────────────────────────────────

export interface Addon {
  id: string;
  /** 'revision' is the price of a revision past the free ones. */
  kind?: 'addon' | 'revision';
  title?: string | null;
  turnaroundDays?: number | null;
  declineReason?: string | null;
  amountPaise: number;
  note: string | null;
  status: AddonStatus;
  payMethod: PayMethod | null;
  returnedPaise: number | null;
  refundedAt: string | null;
  refundMethod: string | null;
  createdAt: string;
  paidAt: string | null;
  closedAt: string | null;
}

export function getAddons(orderId: string): Promise<{ addons: Addon[] }> {
  return api<{ addons: Addon[] }>(`/api/orders/${encodeURIComponent(orderId)}/addons`);
}

export type PayAddonResult =
  | { status: 'paid' }
  /** The card paid something no longer owed, so the money came back as coins. */
  | { status: 'returned' }
  | { status: 'cancelled' }
  | { status: 'pending'; message: string }
  | { status: 'failed'; reason: string };

/**
 * Pays an add-on with coins or card.
 *
 * `expectedAmountPaise` is what the client was shown; the server refuses, not
 * recharges, if the quote moved. A card payment opens the hosted checkout and
 * then verifies. Once the money has moved a failed verify never reads as "try
 * again": the webhook records it, and paying a second time would double-charge.
 */
export async function payAddon(
  orderId: string,
  addonId: string,
  payMethod: PayMethod,
  expectedAmountPaise: number,
  serviceTitle: string,
): Promise<PayAddonResult> {
  const base = `/api/orders/${encodeURIComponent(orderId)}/addons/${encodeURIComponent(addonId)}`;
  const res = await api<{ paid: boolean; addon?: Addon; razorpay?: { orderId: string; amount: number } }>(
    `${base}/pay`,
    { method: 'POST', body: { payMethod, expectedAmountPaise } },
  );

  if (res.paid) return { status: 'paid' };
  if (!res.razorpay) return { status: 'failed', reason: 'This add-on could not be paid right now.' };

  const paid = await openCheckout(res.razorpay.orderId, `${serviceTitle} — add-on`);
  if (paid.status === 'cancelled') return { status: 'cancelled' };
  if (paid.status !== 'ok') return { status: 'failed', reason: paid.reason };

  try {
    const verified = await api<{ paid: boolean; returnedAsCoins: boolean; addon: Addon }>(
      `${base}/pay/verify`,
      {
        method: 'POST',
        body: {
          razorpayOrderId: paid.orderId,
          razorpayPaymentId: paid.paymentId,
          razorpaySignature: paid.signature,
        },
      },
    );
    return { status: verified.returnedAsCoins ? 'returned' : 'paid' };
  } catch {
    return {
      status: 'pending',
      message:
        'Payment received, but the add-on is not confirmed yet. It will update here shortly. Do not pay again.',
    };
  }
}

/** The reason is required, and the lawyer reads it. */
export function declineAddon(orderId: string, addonId: string, reason: string): Promise<{ addon: Addon }> {
  return api<{ addon: Addon }>(
    `/api/orders/${encodeURIComponent(orderId)}/addons/${encodeURIComponent(addonId)}/decline`,
    { method: 'POST', body: { reason } },
  );
}

// ── The client's decisions on a delivered document ──────────────────────────

export function approveOrder(orderId: string): Promise<{ order: { id: string; status?: string } }> {
  return api(`/api/orders/${encodeURIComponent(orderId)}/approve`, { method: 'POST', body: {} });
}

/** `awaitingLawyerChoice`: the free ones are used, and the lawyer now does it free or names a price. */
export function requestRevision(orderId: string, note?: string) {
  return api<{ awaitingLawyerChoice?: boolean }>(`/api/orders/${encodeURIComponent(orderId)}/request-revision`, {
    method: 'POST',
    body: note ? { note } : {},
  });
}

export function requestReview(orderId: string, note?: string) {
  return api(`/api/orders/${encodeURIComponent(orderId)}/request-review`, {
    method: 'POST',
    body: note ? { note } : {},
  });
}

export function rateOrder(orderId: string, rating: number, comment?: string) {
  return api(`/api/orders/${encodeURIComponent(orderId)}/rate`, {
    method: 'POST',
    body: comment ? { rating, comment } : { rating },
  });
}

export function reportProblem(orderId: string, reason: string): Promise<{ ok: boolean; held: boolean }> {
  return api<{ ok: boolean; held: boolean }>(
    `/api/orders/${encodeURIComponent(orderId)}/report-problem`,
    { method: 'POST', body: { reason } },
  );
}
