import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { api, apiBaseUrl } from './api';

/**
 * Paying, without the Razorpay native SDK.
 *
 * The SDK costs several megabytes of APK for a screen shown a handful of
 * times. Instead the backend serves Razorpay's own web checkout and the app
 * opens it in the system browser — a Custom Tab on Android — which is the
 * same checkout the website uses, with the same card and UPI support.
 *
 * The browser closes itself the moment it reaches the app's scheme, and the
 * result rides back in the URL. Nothing in that URL is trusted: it is handed
 * to the server, which proves the payment by verifying the signature against
 * a key secret the app never sees.
 */

export interface CoinPack {
  id: string;
  priceRupees: number;
  coins: number;
  bonusCoins: number;
  totalCoins: number;
  popular: boolean;
}

export async function getCoinPacks(): Promise<{ packs: CoinPack[]; testMode: boolean }> {
  return api<{ packs: CoinPack[]; testMode: boolean }>('/api/wallet/packs', { auth: false });
}

interface TopupOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  testMode: boolean;
}

export type PaymentOutcome =
  | { status: 'paid'; walletPaise: number; creditedPaise: number; bonusPaise: number }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: string };

/** Where checkout sends the browser when it is finished, either way. */
const RETURN_URL = Linking.createURL('pay');

/**
 * Runs a wallet top-up end to end: open the order, take the payment, credit
 * the balance.
 *
 * Cancellation is a normal outcome, not an error — people change their minds
 * at a payment screen, and throwing would make the caller treat that as a
 * fault worth reporting.
 *
 * `extend` is how a top-up started from a running call or chat also raises
 * that consultation's held credit, in the same request that pays — the
 * server reads `extendConsultationId`/`extendToMinutes` back off this same
 * order at /verify, so a top-up that omits them tops up the wallet only and
 * leaves the consultation's hold untouched.
 */
export async function topUpWallet(
  amountPaise: number,
  packId?: string,
  extend?: { consultationId: string; toMinutes: number },
): Promise<PaymentOutcome> {
  const order = await api<TopupOrder>('/api/wallet/topup/order', {
    method: 'POST',
    body: {
      amountPaise,
      ...(packId ? { packId } : {}),
      ...(extend
        ? { extendConsultationId: extend.consultationId, extendToMinutes: extend.toMinutes }
        : {}),
    },
  });

  const result = await openCheckout(order.orderId, 'LX Coins top-up');
  if (result.status !== 'ok') return result;

  // Verified server-side. Until this returns, no balance has moved.
  const credited = await api<{
    ok: boolean;
    walletPaise: number;
    creditedPaise?: number;
    bonusPaise?: number;
  }>('/api/wallet/topup/verify', {
    method: 'POST',
    body: {
      razorpayOrderId: result.orderId,
      razorpayPaymentId: result.paymentId,
      razorpaySignature: result.signature,
    },
  });

  return {
    status: 'paid',
    walletPaise: credited.walletPaise,
    creditedPaise: credited.creditedPaise ?? 0,
    bonusPaise: credited.bonusPaise ?? 0,
  };
}

interface ApplicationOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  testMode: boolean;
  serviceTitle: string | null;
  govtDuty: string | null;
}

export type ApplicationPaymentOutcome =
  | { status: 'paid'; applicationId: string }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: string };

/**
 * Pays for a document application that has already been submitted.
 *
 * The price is the server's: create-order reads it from the catalogue against
 * the application id, so the app never names an amount.
 */
export async function payForApplication(
  applicationId: string,
): Promise<ApplicationPaymentOutcome> {
  const order = await api<ApplicationOrder>('/api/payment/create-order', {
    method: 'POST',
    body: { applicationId },
  });

  const result = await openCheckout(order.orderId, order.serviceTitle ?? 'LegalX service');
  if (result.status !== 'ok') return result;

  await api('/api/payment/verify', {
    method: 'POST',
    body: {
      razorpayOrderId: result.orderId,
      razorpayPaymentId: result.paymentId,
      razorpaySignature: result.signature,
    },
  });

  return { status: 'paid', applicationId };
}

type CheckoutResult =
  | { status: 'ok'; orderId: string; paymentId: string; signature: string }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: string };

/** Opens the hosted checkout and waits for the browser to come back. */
export async function openCheckout(orderId: string, description: string): Promise<CheckoutResult> {
  const url =
    `${apiBaseUrl()}/api/payment/checkout` +
    `?order_id=${encodeURIComponent(orderId)}` +
    `&return_url=${encodeURIComponent(RETURN_URL)}` +
    `&description=${encodeURIComponent(description)}`;

  const result = await WebBrowser.openAuthSessionAsync(url, RETURN_URL, {
    // Keeps the tab in the app's own task, so Android's back button returns
    // here rather than to whatever was last in the browser.
    showInRecents: false,
  });

  // The person dismissed the tab before checkout finished. The webhook will
  // still record a payment that completed after they walked away.
  if (result.type !== 'success') return { status: 'cancelled' };

  return readReturnUrl(result.url);
}

/**
 * Reads the outcome out of the URL checkout came back on.
 *
 * Exported for its tests: everything about this is string handling, and it is
 * the one part of the flow that can be checked without a payment gateway.
 */
export function readReturnUrl(url: string): CheckoutResult {
  const { queryParams } = Linking.parse(url);
  const get = (k: string) => {
    const v = queryParams?.[k];
    return typeof v === 'string' ? v : undefined;
  };

  const status = get('status');

  if (status === 'ok') {
    const orderId = get('order_id');
    const paymentId = get('payment_id');
    const signature = get('signature');

    // A success missing any of the three cannot be verified, so it is not a
    // success. Saying so beats sending the server a request it must refuse.
    if (!orderId || !paymentId || !signature) {
      return { status: 'failed', reason: 'That payment came back incomplete.' };
    }
    return { status: 'ok', orderId, paymentId, signature };
  }

  if (status === 'failed') {
    return { status: 'failed', reason: get('reason') || 'Payment failed.' };
  }

  return { status: 'cancelled' };
}
