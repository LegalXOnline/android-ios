import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@providers/AuthProvider';
import { ApiError } from '@services/api';
import { getPlatformFees } from '@services/config.service';
import {
  getServiceLawyers,
  placeOrder,
  type LawyerSort,
  type PayMethod,
  type ServiceLawyer,
} from '@services/documentOrders.service';
import { getWalletBalance } from '@services/profile.service';
import { getServiceBySlug } from '@services/services.service';
import {
  AppHeader,
  AppTextInput,
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
  SpringPressable,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { newRequestId, orderCost, rupees, titleFromSlug } from './orderText';

const SORTS: { id: LawyerSort; label: string }[] = [
  { id: 'price', label: 'Price' },
  { id: 'turnaround', label: 'Delivery time' },
  { id: 'rating', label: 'Rating' },
];

/**
 * Pick a lawyer at their own price and pay.
 *
 * No files are attached here: the order API takes none, they are shared with
 * the lawyer once the order exists.
 */
export function ChooseLawyerScreen() {
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/documentation');
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { user } = useAuth();

  const [title, setTitle] = useState(titleFromSlug(slug ?? ''));
  const [sort, setSort] = useState<LawyerSort>('price');
  const [lawyers, setLawyers] = useState<ServiceLawyer[] | null>(null);
  const [platformFeePaise, setPlatformFeePaise] = useState(0);
  const [govtDuty, setGovtDuty] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [method, setMethod] = useState<PayMethod>('coins');
  const [consent, setConsent] = useState(false);
  const [notes, setNotes] = useState('');
  const [balancePaise, setBalancePaise] = useState<number | null>(null);
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState('');
  const requestId = useRef(newRequestId());
  const busy = useRef(false);

  /** Bumped to read the list again: on retry, and when a price has moved. */
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    if (!slug) return;
    let stale = false;
    // Without the platform fee the total is not known, so nothing can be paid.
    Promise.all([getServiceLawyers(slug, sort), getPlatformFees()])
      .then(([data, fees]) => {
        if (stale) return;
        setPlatformFeePaise(fees.order);
        setLawyers(data.lawyers);
        setGovtDuty(data.govtDuty);
        setLoadError('');
      })
      .catch((e: Error) => !stale && setLoadError(e.message));
    return () => {
      stale = true;
    };
  }, [slug, sort, version]);

  useEffect(() => {
    if (!slug) return;
    void getServiceBySlug(slug).then((s) => s && setTitle(s.title));
  }, [slug]);

  const loadBalance = useCallback(() => {
    if (!user) return;
    // Welcome credit pays for documents too, and is spent first.
    getWalletBalance()
      .then((w) => setBalancePaise(w.spendablePaise))
      .catch(() => setBalancePaise(null));
  }, [user]);

  useEffect(loadBalance, [loadBalance]);

  const selected = lawyers?.find((l) => l.slug === selectedId) ?? null;
  const cost = orderCost(selected?.pricePaise ?? 0, platformFeePaise);
  const short = method === 'coins' && selected != null && balancePaise != null && balancePaise < cost.totalPaise;

  /** A different lawyer or method is a different order, so it needs its own key. */
  const choose = (id: string, m: PayMethod) => {
    if (busy.current) return;
    if (id !== selectedId || m !== method) requestId.current = newRequestId();
    setSelectedId(id);
    setMethod(m);
    setMessage('');
  };

  const pay = async () => {
    if (!selected || !slug || busy.current) return;
    if (!user) {
      router.push('/(auth)/login' as Href);
      return;
    }
    busy.current = true;
    setPaying(true);
    setMessage('');
    try {
      const result = await placeOrder({
        serviceSlug: slug,
        serviceTitle: title,
        lawyerId: selected.slug,
        payMethod: method,
        expectedPricePaise: selected.pricePaise,
        clientRequestId: requestId.current,
        openOfferConsent: consent,
        customerNotes: notes.trim() || undefined,
      });
      if (result.status === 'placed') {
        router.replace({ pathname: '/orders/[id]', params: { id: result.orderId } } as unknown as Href);
        return;
      }
      setMessage(
        result.status === 'failed'
          ? result.reason
          : 'Payment window closed. If money was taken, the order will appear in My Orders.',
      );
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'PRICE_CHANGED') {
        requestId.current = newRequestId();
        reload();
      }
      // No reply, or a server error: the order may still have gone through.
      const unsure = !err.status || err.status >= 500;
      setMessage(unsure ? `${err.message} Check My Orders before trying again.` : err.message);
      loadBalance();
    } finally {
      busy.current = false;
      setPaying(false);
    }
  };

  const header = <AppHeader title="Choose a lawyer" showBack onBackPress={goBack} showProfile={false} />;

  if (loadError && !lawyers) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        <ErrorState description={loadError} onRetry={reload} />
      </SafeScreenWrapper>
    );
  }

  if (!lawyers) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        <LoadingIndicator />
      </SafeScreenWrapper>
    );
  }

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{title}</Text>
          {govtDuty ? <Text style={styles.muted}>Government charges are separate: {govtDuty}</Text> : null}

          {lawyers.length === 0 ? (
            <EmptyState
              icon="scales"
              title="No lawyer offers this yet"
              description="Please check again soon, or talk to a lawyer about it."
              actionLabel="Talk to a lawyer"
              onActionPress={() => router.push('/(tabs)/talk-to-lawyer' as Href)}
            />
          ) : (
            <>
              <View style={styles.chips}>
                {SORTS.map((s) => (
                  <Chip key={s.id} label={s.label} selected={sort === s.id} onPress={() => setSort(s.id)} />
                ))}
              </View>

              {lawyers.map((l) => {
                const on = l.slug === selectedId;
                return (
                  <SpringPressable
                    key={l.slug}
                    onPress={() => choose(l.slug, method)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${l.name}, ${rupees(l.pricePaise)}`}
                    style={[styles.card, on && styles.cardOn]}
                  >
                    <Avatar uri={l.photoUrl} initials={l.initials} />
                    <View style={styles.fill}>
                      <Text style={styles.name}>{l.name}</Text>
                      <Text style={styles.muted}>
                        {l.experience} yrs
                        {l.reviewCount > 0 ? ` · ${l.rating.toFixed(1)} (${l.reviewCount})` : ''}
                        {l.turnaroundDays ? ` · ${l.turnaroundDays} days` : ''}
                      </Text>
                      <Text style={styles.muted}>{l.languages.join(', ')}</Text>
                    </View>
                    <Text style={styles.price}>{rupees(l.pricePaise)}</Text>
                  </SpringPressable>
                );
              })}

              {selected ? (
                <>
                  <Text style={styles.section}>Pay with</Text>
                  <View style={styles.chips}>
                    <Chip label="LX coins" selected={method === 'coins'} onPress={() => choose(selected.slug, 'coins')} />
                    <Chip label="UPI / Card" selected={method === 'razorpay'} onPress={() => choose(selected.slug, 'razorpay')} />
                  </View>
                  {method === 'coins' && balancePaise != null ? (
                    <Text style={styles.muted}>Coin balance: {rupees(balancePaise)}, welcome credit included</Text>
                  ) : null}

                  <AppTextInput
                    label="Note for the lawyer"
                    optional
                    multiline
                    maxLength={2000}
                    value={notes}
                    onChangeText={setNotes}
                  />

                  <SpringPressable
                    onPress={() => !paying && setConsent((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: consent }}
                    style={styles.consent}
                  >
                    <View style={[styles.box, consent && styles.boxOn]}>
                      {consent ? <Icon name="check" size={16} color={LX.onGold} /> : null}
                    </View>
                    <Text style={styles.consentText}>
                      If this lawyer does not take my order, offer it to other verified lawyers for up to 24 hours at the
                      same price or less. Any difference comes back as LX coins. If nobody takes it, the order price is refunded in full.
                    </Text>
                  </SpringPressable>

                  <View style={styles.bill}>
                    <BillRow label="Order price" value={rupees(selected.pricePaise)} />
                    {platformFeePaise > 0 ? <BillRow label="Platform fee" value={rupees(platformFeePaise)} /> : null}
                    <BillRow label="Total" value={rupees(cost.totalPaise)} strong />
                    {cost.feeNote ? <Text style={styles.feeNote}>{cost.feeNote}</Text> : null}
                  </View>
                </>
              ) : null}
            </>
          )}
        </ScrollView>

        {selected ? (
          <View style={styles.footer}>
            {message ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {message}
              </Text>
            ) : null}
            {short ? (
              <SecondaryButton label="Add LX coins" onPress={() => router.push('/billing/buy-coins' as Href)} />
            ) : (
              <PrimaryButton
                label={user ? `Pay ${rupees(cost.totalPaise)}` : 'Sign in to order'}
                onPress={() => void pay()}
                loading={paying}
                disabled={paying}
              />
            )}
            {short ? (
              <PrimaryButton label="I have added coins" variant="text" onPress={loadBalance} />
            ) : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeScreenWrapper>
  );
}

function BillRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.billRow}>
      <Text style={strong ? styles.name : styles.feeNote}>{label}</Text>
      <Text style={strong ? styles.name : styles.feeNote}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 20, gap: 12 },
  title: { ...LXType.headlineSmall, color: LX.ink },
  section: { ...LXType.sectionTitle, color: LX.ink, marginTop: 8 },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: LXShape.md,
    borderWidth: 2,
    borderColor: LX.surface,
    backgroundColor: LX.surface,
  },
  cardOn: { borderColor: LX.goldText, backgroundColor: LX.goldSofter },
  name: { ...LXType.titleSmall, color: LX.ink },
  price: { ...LXType.title, color: LX.ink },
  bill: { gap: 8, padding: 16, borderRadius: LXShape.md, backgroundColor: LX.surface },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  feeNote: { ...LXType.bodySmall, color: LX.ink },
  consent: { flexDirection: 'row', gap: 12, paddingVertical: 8, minHeight: 48 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: LX.inkFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: LX.gold, borderColor: LX.gold },
  consentText: { ...LXType.bodySmall, color: LX.ink, flex: 1 },
  footer: { paddingHorizontal: 20, paddingVertical: 12, gap: 8, backgroundColor: LX.surface },
  error: { ...LXType.bodySmall, color: LX.danger },
});
