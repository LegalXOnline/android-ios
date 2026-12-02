/**
 * Lawyer Profile Route — SCR-09
 *
 * Spec: 09_Module_Talk_to_Lawyer.md
 */
import { useLocalSearchParams } from 'expo-router';

import { LawyerProfileScreen } from '@features/lawyer/LawyerProfileScreen';
import type { ConsultationType } from '@services/consultations.service';

const MODES = new Set<ConsultationType>(['chat', 'voice', 'video']);

export default function LawyerProfileRoute() {
  const { id, mode, topic } = useLocalSearchParams<{
    id: string;
    mode?: string;
    topic?: string;
  }>();

  // A directory card can arrive with a mode already chosen; anything else in
  // the query string is ignored rather than trusted.
  const initialMode = MODES.has(mode as ConsultationType)
    ? (mode as ConsultationType)
    : undefined;

  return (
    <LawyerProfileScreen
      lawyerId={id ?? ''}
      initialMode={initialMode}
      topic={typeof topic === 'string' ? topic : undefined}
    />
  );
}
