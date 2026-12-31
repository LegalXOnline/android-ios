import type { RefundPreview } from '@features/profile/walletText';

import { api, apiAssetUrl } from './api';
import { openCheckout } from './payment.service';

/**
 * Lawyer-priced document orders (backend routes/orders.ts).
 *
 * The server owns every price. `expectedPricePaise` only tells it what the
 * client saw, so a price that moved is refused instead of charged.
 */

export type DocStatus =
  | 'new'
  | 'accepted'
  | 'in_progress'
  | 'awaiting_client'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type PayMethod = 'coins' | 'razorpay';
export type LawyerSort = 'price' | 'turnaround' | 'rating';

export interface ServiceLawyer {
  /** The lawyer's account id: what an order is placed against. */
  slug: string;
  name: string;
  initials: string;
  photoUrl: string | null;
  experience: number;
  rating: number;
  reviewCount: number;
  languages: string[];
  pricePaise: number;
  turnaroundDays: number | null;
}

export interface DocumentOrder {
  id: string;
  orderNumber: string;
  serviceSlug: string;
  lawyerId: string | null;
  status: DocStatus;
  pricePaise: number | null;
  payMethod: PayMethod | null;
  acceptDeadline: string | null;
  openOfferConsent: boolean;
  openOffer: { expiresAt: string } | null;
  /** Nobody took it: a card payment waits this long for the client to say where it goes. */
  refundChoice?: { until: string; amountPaise: number } | null;
  /** When silence becomes acceptance. */
  autoAcceptAt?: string | null;
  createdAt: string;
  /** Absent from a server that charges no platform fee. */
  receipt_summary?: { platform_fee_paise: number; total_charged_paise: number };
}

export interface DocumentOrderDetail extends DocumentOrder {
  customerNotes: string | null;
  underReview: boolean;
  revisionCount: number;
  maxRevisions: number;
  rating?: number | null;
  ratingComment?: string | null;
  counterpartyName: string | null;
  paidPaise?: number | null;
  offerCreditPaise?: number;
  /** Paid on top, for a lawyer who charges more. */
  offerExtraPaise?: number;
  /** Lawyers asking for the difference, while one can still be paid. */
  offerRequests?: OfferRequest[];
  declineReason?: string | null;
  /** What cancelling now gives back, while it can be cancelled. */
  refundPreview?: RefundPreview | null;
  refund: {
    method: string | null;
    amountPaise: number | null;
    bonusPaise: number | null;
    refundedAt: string | null;
  };
}

/** A lawyer who charges more than was paid, asking for the difference. */
export interface OfferRequest {
  id: string;
  state: 'open' | 'paid' | 'taken' | 'over';
  extraPaise: number;
  createdAt: string;
  /** Why it can no longer be paid; shown as it is. */
  message: string | null;
  returnedPaise: number | null;
  lawyer: ServiceLawyer;
}

export interface TimelineEntry {
  status: DocStatus;
  note: string | null;
  createdAt: string;
}

export interface Deliverable {
  id: string;
  version: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string | null;
  createdAt: string;
}

export async function getServiceLawyers(slug: string, sort: LawyerSort) {
  const data = await api<{ lawyers: ServiceLawyer[]; govtDuty?: string | null }>(
    `/api/services/${encodeURIComponent(slug)}/lawyers?sort=${sort}`,
    { auth: false },
  );
  return {
    govtDuty: data.govtDuty ?? null,
    lawyers: data.lawyers.map((l) => ({ ...l, photoUrl: apiAssetUrl(l.photoUrl) })),
  };
}

export interface PlaceOrderInput {
  serviceSlug: string;
  serviceTitle: string;
  lawyerId: string;
  payMethod: PayMethod;
  expectedPricePaise: number;
  /** Reused on a retry, so a lost reply cannot charge twice. */
  clientRequestId: string;
  customerNotes?: string;
}

export type PlaceOrderResult =
  | { status: 'placed'; orderId: string }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: string };

interface CreateResponse {
  paid: boolean;
  order?: DocumentOrder;
  razorpay?: { orderId: string };
}

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const res = await api<CreateResponse>('/api/orders', {
    method: 'POST',
    body: {
      serviceSlug: input.serviceSlug,
      lawyerId: input.lawyerId,
      payMethod: input.payMethod,
      expectedPricePaise: input.expectedPricePaise,
      clientRequestId: input.clientRequestId,
      // Every order may pass to another lawyer; the screen says so before payment.
      open_offer_consent: true,
      ...(input.customerNotes ? { customerNotes: input.customerNotes } : {}),
    },
  });

  if (res.paid && res.order) return { status: 'placed', orderId: res.order.id };
  if (!res.razorpay) return { status: 'failed', reason: 'The order could not be started.' };

  const paid = await openCheckout(res.razorpay.orderId, input.serviceTitle);
  if (paid.status !== 'ok') return paid;

  // The money has moved. A failure from here must not read as "try again": the
  // webhook records the order even if this call never lands.
  try {
    const verified = await api<{ order: DocumentOrder }>('/api/orders/razorpay/verify', {
      method: 'POST',
      body: {
        razorpayOrderId: paid.orderId,
        razorpayPaymentId: paid.paymentId,
        razorpaySignature: paid.signature,
      },
    });
    return { status: 'placed', orderId: verified.order.id };
  } catch {
    return {
      status: 'failed',
      reason: 'Payment received, but the order is not confirmed yet. Check My Orders in a few minutes. Do not pay again.',
    };
  }
}

export async function getDocumentOrders(): Promise<DocumentOrder[]> {
  const { orders } = await api<{ orders: DocumentOrder[] }>('/api/orders');
  return orders;
}

export function getDocumentOrder(id: string) {
  return api<{ order: DocumentOrderDetail; timeline: TimelineEntry[] }>(
    `/api/orders/${encodeURIComponent(id)}`,
  );
}

export async function getDeliverables(id: string): Promise<Deliverable[]> {
  const { deliverables } = await api<{ deliverables: Deliverable[] }>(
    `/api/orders/${encodeURIComponent(id)}/deliverables`,
  );
  return deliverables;
}

export function cancelDocumentOrder(id: string, refundMethod: PayMethod) {
  return api<{ refund: { ok: boolean; message?: string } }>(
    `/api/orders/${encodeURIComponent(id)}/cancel`,
    { method: 'POST', body: { refundMethod } },
  );
}

/** One lawyer's request for the difference. It can be read after it has closed. */
export async function getOfferRequest(id: string, requestId: string) {
  const data = await api<{ order: DocumentOrder; serviceTitle: string; request: OfferRequest }>(
    `/api/orders/${encodeURIComponent(id)}/offer-requests/${encodeURIComponent(requestId)}`,
  );
  const { lawyer } = data.request;
  return { ...data, request: { ...data.request, lawyer: { ...lawyer, photoUrl: apiAssetUrl(lawyer.photoUrl) } } };
}

/** Where the card payment of an order nobody took goes. Only the first answer counts. */
export function chooseRefund(id: string, refundMethod: PayMethod) {
  return api<{ refund: { ok: boolean; message?: string } }>(
    `/api/orders/${encodeURIComponent(id)}/refund-choice`,
    { method: 'POST', body: { refundMethod } },
  );
}
