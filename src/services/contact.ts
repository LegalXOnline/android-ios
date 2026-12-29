import * as Linking from 'expo-linking';

const WHATSAPP = (process.env.EXPO_PUBLIC_WHATSAPP_NUMBER ?? '918252208569').replace(/\D/g, '');

/** The address on the website's own footer. */
export const SUPPORT_EMAIL = 'contact@legalxonline.com';

/** Resolves false when nothing on the phone could open it, so the caller can say so. */
async function open(...urls: string[]): Promise<boolean> {
  for (const url of urls) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // Not installed, or no handler: try the next.
    }
  }
  return false;
}

/** The app where it is installed, the web page otherwise. The text is an editable draft. */
export function openWhatsApp(): Promise<boolean> {
  const text = encodeURIComponent('Hi LegalX, I need help.');
  return open(`whatsapp://send?phone=${WHATSAPP}&text=${text}`, `https://wa.me/${WHATSAPP}?text=${text}`);
}

export const openEmail = (): Promise<boolean> => open(`mailto:${SUPPORT_EMAIL}`);
