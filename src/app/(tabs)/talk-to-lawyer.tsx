/**
 * Talk to Lawyer Tab — SCR-07
 *
 * Spec: 09_Module_Talk_to_Lawyer.md
 */
import { useLocalSearchParams } from 'expo-router';

import { LawyerListingScreen } from '@features/lawyer/LawyerListingScreen';

export default function TalkToLawyerTab() {
  // Set when a document page sent them here, so the directory can say what
  // the consultation is about and the chat can open with it written.
  const { topic } = useLocalSearchParams<{ topic?: string }>();

  return <LawyerListingScreen topic={typeof topic === 'string' ? topic : undefined} />;
}
