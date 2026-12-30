import { useState } from 'react';

import { useAuth } from '@providers/AuthProvider';
import { ErrorState, LoadingIndicator, SafeScreenWrapper } from '@shared/components';

/**
 * A session is stored but could not be checked, and this phone remembers no
 * profile to open with. The client is not signed out, and is told so.
 */
export function OfflineStartScreen() {
  const { refresh } = useAuth();
  const [checking, setChecking] = useState(false);

  const retry = () => {
    setChecking(true);
    void refresh().finally(() => setChecking(false));
  };

  return (
    <SafeScreenWrapper>
      {checking ? (
        <LoadingIndicator fullScreen />
      ) : (
        <ErrorState
          title="Could not reach LegalX"
          description="You are still signed in. Check your connection and try again."
          onRetry={retry}
        />
      )}
    </SafeScreenWrapper>
  );
}
