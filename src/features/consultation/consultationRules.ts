/**
 * What the consultation rooms show about time, money and running out.
 *
 * Display only: the server decides every charge. These mirror its arithmetic
 * (legalX-backend/src/lib/consultation.ts) for the moments before it has sent a
 * figure of its own. Free of React so they can be tested.
 */

/**
 * Seconds that will be billed. Time past what was paid for is not, unless the
 * client extends, so the clock and the cost stand still there.
 */
export function billedSeconds(elapsed: number, heldMinutes: number | null | undefined): number {
  return heldMinutes ? Math.min(elapsed, heldMinutes * 60) : elapsed;
}

/** Mirrors the server's clientChargeRupees(): by the second, one minute at least. */
export function chargeRupees(seconds: number, feePerMinute: number): number {
  if (!(seconds > 0) || !(feePerMinute > 0)) return 0;
  return Math.max(Math.ceil((seconds / 60) * feePerMinute), feePerMinute);
}

/**
 * Which consultation to ask for a file. The thread is kept per client and
 * advocate, so it shows earlier consultations' files too, and the server hands
 * each out only under its own. A message just sent comes back without the id.
 */
export function attachmentConsultationId(
  message: { consultation_id?: string | null },
  currentId: string,
): string {
  return message.consultation_id ?? currentId;
}

/** Over only when the server has closed it. Out of paid time is not over. */
export function isConsultationOver(c: { status: string; endedAt: string | null }): boolean {
  return c.endedAt !== null || c.status === 'completed' || c.status === 'cancelled';
}

export function needsTopUp(c: { lowBalance: boolean; exhausted: boolean; over: boolean }): boolean {
  return !c.over && (c.lowBalance || c.exhausted);
}

export function topUpMessage(c: {
  exhausted: boolean;
  secondsRemaining: number | null;
  /** How long the server still holds the room open. Null when it did not say. */
  graceSeconds: number | null;
}): string {
  if (c.exhausted) {
    if (c.graceSeconds === null) return 'Your paid time is used up. Top up within 2 minutes to continue.';
    if (c.graceSeconds <= 0) return 'Your paid time is used up. Top up now to continue.';
    const left = Math.ceil(c.graceSeconds);
    return `Your paid time is used up. Top up within ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} to continue.`;
  }
  return c.secondsRemaining !== null && c.secondsRemaining > 0
    ? `About ${Math.ceil(c.secondsRemaining / 60)} min of credit left. Top up to keep going.`
    : 'Your credit is about to run out. Top up to keep going.';
}

const RENEW_MS = 30_000;
/** Close to the end, and in the grace, a top-up has to be picked up quickly. */
export const RENEW_LOW_MS = 5_000;
const LOW_SECONDS = 120;

/**
 * When a call next asks for a token. Timed to land just after the money ends,
 * so the grace is seen before the other side's token lapses and they drop out.
 */
export function nextRenewMs(secondsRemaining: number | null): number {
  if (secondsRemaining === null) return RENEW_MS;
  if (secondsRemaining > LOW_SECONDS) return Math.min(RENEW_MS, (secondsRemaining - LOW_SECONDS) * 1000);
  return Math.min(RENEW_LOW_MS, (secondsRemaining + 1) * 1000);
}
