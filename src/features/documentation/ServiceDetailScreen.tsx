import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@providers/AuthProvider';
import {
  AppHeader,
  Badge,
  ErrorState,
  FaqAccordion,
  Icon,
  LoadingIndicator,
  SafeScreenWrapper,
  SpringPressable,
  TonalIcon,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { getServiceBySlug, type ServiceDetail } from '@services/services.service';
import { getBillingOrder, setBillingOrder } from '../billing/billing.store';

import { ConsultBeforeFiling } from './components/ConsultBeforeFiling';
import { HowItWorks } from './components/HowItWorks';

export function ServiceDetailScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [service, setService] = useState<ServiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const found = await getServiceBySlug(id);
      if (!cancelled) {
        setService(found);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  if (loading) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Service" showBack onBackPress={goBack} showProfile={false} />
        <LoadingIndicator />
      </SafeScreenWrapper>
    );
  }

  if (!service) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Service" showBack onBackPress={goBack} showProfile={false} />
        <ErrorState
          title="Service not found"
          description="We could not load this service. Check your connection and try again."
          onRetry={() => {
            setLoading(true);
            setAttempt((n) => n + 1);
          }}
        />
      </SafeScreenWrapper>
    );
  }

  const handleBuyNow = () => {
    const existing = getBillingOrder();
    const price = service.priceNumeric;
    setBillingOrder({
      order_type: 'document',
      item_id: service.slug,
      item_title: service.title,
      price,
      discount_amount: 0,
      tax_amount: Math.round(price * 0.18),
      total_amount: Math.round(price * 1.18),
      // From the session. A blank field is honest; a made-up name is not.
      user_name: user ? `${user.firstName} ${user.lastName}`.trim() : '',
      user_email: user?.email ?? '',
      user_phone: existing.user_phone ?? '',
    });

    if (service.requiredDocs.length > 0) {
      router.push(`/documents/${service.slug}` as Href);
      return;
    }
    router.push('/billing' as Href);
  };

  const requiredList = service.requiredDocs.filter((d) => d.required);
  const optionalList = service.requiredDocs.filter((d) => !d.required);

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title={service.title} showBack onBackPress={goBack} showProfile={false} />

      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <TonalIcon icon="document" size={64} tone="gold" iconSize={32} />
            <Text style={styles.breadcrumb}>{service.breadcrumb}</Text>
            <Text style={styles.title}>{service.title}</Text>
            <Text style={styles.summary}>{service.description}</Text>
            <View style={styles.badges}>
              <Badge label={service.tag} variant="tonal" />
              {service.estimatedTime ? (
                <Badge label={service.estimatedTime} variant="info" />
              ) : null}
            </View>
          </View>

          <View style={styles.priceCard}>
            <Text style={styles.priceLabel}>Package price</Text>
            <Text style={styles.price}>{service.priceLine}</Text>
            <Text style={styles.priceNote}>
              Includes GST, government portal filing and an advocate review.
            </Text>
          </View>

          <ConsultBeforeFiling serviceTitle={service.title} />

          <Section title="Key details">
            {service.keyPoints.map((point) => (
              <Bullet key={point} text={point} />
            ))}
          </Section>

          <Section title="What is this service?">
            <Text style={styles.body}>{service.definition}</Text>
            {service.definitionQuote ? (
              <View style={styles.quote}>
                <Text style={styles.quoteText}>{service.definitionQuote}</Text>
              </View>
            ) : null}
          </Section>

          <Section title="Benefits">
            {service.benefits.map((benefit) => (
              <Bullet key={benefit} text={benefit} />
            ))}
          </Section>

          <Section title="Required documents">
            <View style={styles.docCard}>
              <Text style={styles.docHeading}>Mandatory</Text>
              {requiredList.map((item) => (
                <DocRow key={item.id} name={item.name} formats={item.acceptedFormats} />
              ))}

              {optionalList.length > 0 && (
                <>
                  <Text style={[styles.docHeading, styles.docHeadingSpaced]}>Optional</Text>
                  {optionalList.map((item) => (
                    <DocRow key={item.id} name={item.name} formats={item.acceptedFormats} muted />
                  ))}
                </>
              )}
            </View>
          </Section>

          <Section title="What's included">
            {service.features.map((feature) => (
              <Bullet key={feature} text={feature} />
            ))}
          </Section>

          <Section title="How it works">
            <HowItWorks />
            {service.howItWorks.map((step, i) => (
              <View key={step.title} style={styles.step}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{i + 1}</Text>
                </View>
                <View style={styles.stepText}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepBody}>{step.description}</Text>
                </View>
              </View>
            ))}
          </Section>

          {service.faqs.length > 0 && (
            <Section title="Frequently asked">
              <FaqAccordion
                items={service.faqs.map((f, i) => ({ id: String(i), question: f.q, answer: f.a }))}
              />
            </Section>
          )}
        </ScrollView>

        <View style={[styles.actionBar, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.actionText}>
            <Text style={styles.actionLabel}>Total</Text>
            <Text style={styles.actionPrice}>{service.priceLine}</Text>
          </View>

          <SpringPressable
            onPress={handleBuyNow}
            accessibilityRole="button"
            testID="buy-now-button"
            style={styles.buyButton}
          >
            <Text style={styles.buyText}>
              {service.requiredDocs.length > 0 ? 'Continue' : 'Buy now'}
            </Text>
            <Icon name="arrowRight" size={18} color={LX.onGold} />
          </SpringPressable>
        </View>
      </View>
    </SafeScreenWrapper>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <Icon name="check" size={16} color={LX.goldText} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

function DocRow({ name, formats, muted = false }: { name: string; formats: string; muted?: boolean }) {
  return (
    <View style={styles.docRow}>
      <Icon name="document" size={20} color={muted ? LX.inkFaint : LX.goldText} />
      <View style={styles.docText}>
        <Text style={styles.docName}>{name}</Text>
        <Text style={styles.docFormats}>{formats}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LX.bg },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 20 },

  hero: { alignItems: 'center', gap: 8 },
  breadcrumb: { ...LXType.labelSmall, color: LX.inkMuted, marginTop: 4 },
  title: { ...LXType.headlineSmall, color: LX.ink, textAlign: 'center' },
  summary: { ...LXType.bodyMedium, color: LX.inkMuted, textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },

  priceCard: {
    gap: 4,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceSunken,
  },
  priceLabel: { ...LXType.bodySmall, color: LX.inkMuted },
  price: { ...LXType.headlineSmall, color: LX.ink },
  priceNote: { ...LXType.bodySmall, color: LX.inkMuted },

  section: { gap: 12 },
  sectionTitle: { ...LXType.sectionTitle, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.inkMuted },

  quote: {
    paddingLeft: 12,
    borderLeftWidth: 3,
    borderLeftColor: LX.goldSoft,
  },
  quoteText: { ...LXType.bodySmall, color: LX.inkMuted, fontStyle: 'italic' },

  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, ...LXType.bodyMedium, color: LX.inkMuted },

  docCard: {
    gap: 12,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceSunken,
  },
  docHeading: { ...LXType.labelSmall, color: LX.inkMuted },
  docHeadingSpaced: { marginTop: 4 },
  docRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  docText: { flex: 1, minWidth: 0 },
  docName: { ...LXType.titleSmall, color: LX.ink },
  docFormats: { ...LXType.bodySmall, color: LX.inkMuted },

  step: { flexDirection: 'row', gap: 12 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: LXShape.full,
    backgroundColor: LX.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { ...LXType.labelSmall, color: LX.onGoldSoft },
  stepText: { flex: 1, gap: 2, minWidth: 0 },
  stepTitle: { ...LXType.titleSmall, color: LX.ink },
  stepBody: { ...LXType.bodySmall, color: LX.inkMuted },

  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopLeftRadius: LXShape.xl,
    borderTopRightRadius: LXShape.xl,
    backgroundColor: LX.surfaceSunken,
  },
  actionText: { flex: 1 },
  actionLabel: { ...LXType.bodySmall, color: LX.inkMuted },
  actionPrice: { ...LXType.title, color: LX.ink },
  buyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 56,
    paddingHorizontal: 28,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
  },
  buyText: { ...LXType.label, color: LX.onGold },
});
