/**
 * No push routing on web.
 *
 * useLastNotificationResponse reaches straight into the native module, so on
 * web it throws rather than returning null — and it is called from AuthGate,
 * which wraps the whole tree, so the throw took the entire app down before
 * anything rendered. push.service already guards on platform; this is the one
 * entry point that did not.
 */
export function usePushRouting(_enabled: boolean): void {}
