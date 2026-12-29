import { useLocalSearchParams } from 'expo-router';

import { BuyLxCoinsScreen } from '@features/billing/BuyLxCoinsScreen';

export default function BuyLxCoinsRoute() {
  const { consultationId, extendToMinutes } = useLocalSearchParams<{
    consultationId?: string;
    extendToMinutes?: string;
  }>();

  return (
    <BuyLxCoinsScreen
      extendConsultationId={consultationId}
      extendToMinutes={extendToMinutes ? Number(extendToMinutes) : undefined}
    />
  );
}
