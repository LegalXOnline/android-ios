import { api, ApiError } from './api';
import { uploadMultipart } from './upload';

/**
 * Consultations, against the same endpoints the website uses.
 *
 * A client on the phone and a lawyer on the web meet in the same row and the
 * same Agora channel — nothing here is mobile-specific except which side of it
 * we are on.
 */

export type ConsultationType = 'chat' | 'voice' | 'video';

export interface InitiateResult {
  consultationId: string;
  /**
   * Always 'balance': consultations are paid from the wallet only. A balance
   * that cannot cover one is refused outright (402 OUT_OF_CREDIT / 409
   * BALANCE_IN_USE, thrown as an ApiError) rather than returned as a result.
   */
  fundedBy: 'balance';
  channelName?: string;
  agoraAppId?: string;
  authToken?: string;
  uid?: number;
  lawyerName?: string;
  type: ConsultationType;
  creditHeldPaise?: number;
  creditBalancePaise?: number;
}

export async function initiateConsultation(input: {
  lawyerId: string;
  type: ConsultationType;
  maxMinutes?: number;
}): Promise<InitiateResult> {
  return api<InitiateResult>('/api/consultations/initiate', {
    method: 'POST',
    body: { maxMinutes: 30, ...input },
  });
}

/**
 * A fresh RTC token for a session already running.
 *
 * Tokens expire, and a call that outlives one has to renew rather than drop.
 * The App Certificate never leaves the server.
 */
export interface AgoraSession {
  consultationId: string;
  channelName: string;
  agoraAppId: string;
  token: string;
  uid: number;
  role: 'lawyer' | 'client';
  type: ConsultationType;
  status: string;
  counterpartId: string | null;
  counterpartName: string | null;
  feePerMinute: number | null;
  /** Stamped when the lawyer accepts. Null means nobody answered yet. */
  startedAt: string | null;
  endedAt: string | null;
  /**
   * What the held credit still buys, and how long this token itself is good
   * for. The server mints a token no longer than the balance can afford
   * rather than a flat hour — a call does not get free time past what was
   * paid for just because Agora's own session would have let it. A request
   * made once the balance is exhausted does not return this shape at all:
   * see ConsultationExhaustedError below.
   */
  secondsRemaining: number;
  lowBalance: boolean;
  /** Whole minutes paid for so far. Nothing past them is billed. */
  heldMinutes?: number | null;
  tokenTtlSeconds: number;
}

/**
 * Thrown by getAgoraSession when the held credit has run out.
 *
 * Not the end by itself: the server keeps the consultation open for a grace of
 * two minutes, in which a top-up still saves it. `closed` says that is over too
 * and the consultation has been settled.
 */
export class ConsultationExhaustedError extends Error {
  constructor(
    readonly closed: boolean,
    readonly graceSeconds: number | null,
  ) {
    super('This consultation has used all its paid time. Top up to continue.');
    this.name = 'ConsultationExhaustedError';
  }
}

export async function getAgoraSession(consultationId: string): Promise<AgoraSession> {
  try {
    return await api<AgoraSession>(`/api/consultations/${consultationId}/agora-token`);
  } catch (err) {
    if (err instanceof ApiError && err.code === 'BALANCE_EXHAUSTED') {
      const grace = err.body?.graceSecondsRemaining;
      // Only an explicit "not closed" is a promise that a top-up can save it.
      throw new ConsultationExhaustedError(
        err.body?.closed !== false,
        typeof grace === 'number' ? grace : null,
      );
    }
    throw err;
  }
}

/**
 * Reports that this device is in the media session with the other side.
 *
 * The billing clock starts here rather than when credentials were fetched: a
 * call that never connects must cost nothing, however long it spent trying.
 */
export function reportMediaConnected(consultationId: string) {
  return api<{ startedAt: string | null }>(
    `/api/consultations/${consultationId}/media-connected`,
    { method: 'POST' },
  );
}

/**
 * `reason: 'peer_left'` tells the server this side is reporting that the
 * OTHER one dropped, not that anybody chose to hang up — it is left open for
 * its grace period rather than settled outright, so a reconnect or a top-up
 * already in flight can still save it. Omit it for an actual hang-up.
 */
export interface EndResult {
  /** What was taken from the wallet: the bill, not an estimate of it. */
  creditsChargedPaise?: number | null;
  /** Only the paid time ran out, and the client still has a moment to add more. */
  stillOpen?: boolean;
}

export function endConsultation(consultationId: string, reason?: 'peer_left') {
  return api<EndResult>(`/api/consultations/${consultationId}/end`, {
    method: 'POST',
    body: reason ? { reason } : undefined,
  });
}

// ── Chat ────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_size: number | null;
  created_at: string;
  /** Which consultation of the shared thread it was sent in. Not on a send's own answer. */
  consultation_id?: string | null;
}

export interface ChatState {
  conversationId: string;
  messages: ChatMessage[];
  /** Whether there are older ones than these. */
  hasMore?: boolean;
  /** The caller's own account id, so a row can be placed left or right. */
  selfId: string;
  status: string;
  startedAt: string | null;
  endedAt: string | null;

  /**
   * What the held credit still buys. The server has always sent these; the
   * app was dropping them, so the room could not warn before the money ran
   * out and the client was cut off mid-sentence with no notice.
   */
  secondsRemaining: number;
  lowBalance: boolean;
  exhausted: boolean;
  /** Whole minutes paid for so far. Nothing past them is billed. */
  heldMinutes?: number | null;
  /** The platform fee so far. Absent from a server that charges none. */
  platform_fee_paise?: number;
  /** While exhausted: how long the room stays open for a top-up. */
  graceSecondsRemaining?: number | null;
}

/** The newest messages, or with `before` (a message id) the page older than it. */
export function getMessages(consultationId: string, before?: string): Promise<ChatState> {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  return api<ChatState>(`/api/consultations/${consultationId}/messages${query}`);
}

export function sendMessage(
  consultationId: string,
  body: { content?: string; attachmentUrl?: string; attachmentName?: string; attachmentSize?: number },
): Promise<{ message: ChatMessage }> {
  return api<{ message: ChatMessage }>(`/api/consultations/${consultationId}/messages`, {
    method: 'POST',
    body,
  });
}

// ── History ─────────────────────────────────────────────────────────────────

export interface ConsultationSummary {
  id: string;
  type: ConsultationType;
  status: string;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  fee_per_minute: number | null;
  lawyer_id: string;
  /** What was taken from the wallet. Null until the server has settled it. */
  credits_charged_paise: number | null;
}

export async function getMyConsultations(
  page = 1,
): Promise<{ consultations: ConsultationSummary[]; hasMore: boolean }> {
  const { consultations, pagination } = await api<{
    consultations: ConsultationSummary[];
    pagination: { limit: number; total: number };
  }>(`/api/consultations/my?page=${page}`);
  return { consultations, hasMore: page * pagination.limit < pagination.total };
}

/**
 * What one finished consultation cost, in paise. Null while the server has not
 * settled it. There is no route for a single consultation, so it is read from
 * the history, where one that has just ended is on the first page.
 */
export async function getChargedPaise(consultationId: string): Promise<number | null> {
  const { consultations } = await getMyConsultations();
  return consultations.find((c) => c.id === consultationId)?.credits_charged_paise ?? null;
}

/**
 * Rates the lawyer, not the one consultation: only ratings of the lawyer count
 * towards the figure on their profile. A second one replaces the first.
 */
export function rateLawyer(lawyerId: string, rating: number, comment?: string) {
  return api('/api/consultations/review', {
    method: 'POST',
    body: { targetId: lawyerId, targetType: 'lawyer', rating, ...(comment ? { comment } : {}) },
  });
}


/**
 * Uploads a document into a consultation's transcript.
 *
 * Deliberately not the service-checklist uploader: that one writes to the
 * client-docs bucket under the uploader's own folder, and the endpoint that
 * hands the file back to the other side only serves `chat/<consultationId>/`
 * out of the lawyer-docs bucket. A file sent through the wrong one uploads
 * fine and is then unopenable by the person it was sent to.
 *
 * Returns the storage path, never a URL. The bucket is private and the link is
 * signed on read, so a URL stored in the transcript would stop working.
 */
export async function uploadChatAttachment(
  consultationId: string,
  file: { uri: string; name: string; type: string },
): Promise<{ path: string; name: string; size: number }> {
  return uploadMultipart<{ path: string; name: string; size: number }>(
    `/api/upload/chat-attachment?consultationId=${encodeURIComponent(consultationId)}`,
    file,
    'Could not upload that document.',
  );
}


/**
 * A temporary link to one document from a consultation.
 *
 * Asked for as JSON rather than following the endpoint's redirect. The signed
 * URL is what gets handed to a viewer, and reading a Location header back out
 * of a redirect is not something every runtime exposes — the browser still
 * gets the redirect, which is what an <img> or a download needs.
 */
export async function attachmentUrl(consultationId: string, path: string): Promise<string> {
  const { url } = await api<{ url: string }>(
    `/api/consultations/${consultationId}/attachment?format=json&path=${encodeURIComponent(path)}`,
  );
  return url;
}
