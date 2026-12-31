import type { VersionInfo } from '@providers/appVersion';

import { api } from './api';

/** What the platform adds on top of an advocate's price, in paise. */
export interface PlatformFees {
  order: number;
  consultation: number;
}

/**
 * Read from the server, never written into the app. A server from before the
 * fee does not name one, and charges none.
 */
export async function getPlatformFees(): Promise<PlatformFees> {
  const { config } = await api<{
    config: { order_platform_fee_paise?: number; consultation_platform_fee_paise?: number };
  }>('/api/config');
  return {
    order: config.order_platform_fee_paise ?? 0,
    consultation: config.consultation_platform_fee_paise ?? 0,
  };
}

/** The oldest build the server still works with. Asked before sign-in. */
export function getAppVersion(): Promise<VersionInfo> {
  return api<VersionInfo>('/api/app/version?app=client', { auth: false });
}
