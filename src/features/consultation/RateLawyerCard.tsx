import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { rateLawyer } from '@services/consultations.service';
import { AppTextInput, PrimaryButton, StarRating } from '@shared/components';
import { LX, LXShape, LXType } from '@theme';

/** Only for a consultation that really started: an unanswered call says nothing about the lawyer. */
export function RateLawyerCard({ lawyerId, lawyerName }: { lawyerId: string; lawyerName?: string | null }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setSending(true);
    setError('');
    try {
      await rateLawyer(lawyerId, rating, comment.trim() || undefined);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <Text style={styles.title}>Thanks for your rating.</Text>
        <StarRating value={rating} />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>How was your consultation with {lawyerName ?? 'the advocate'}?</Text>
      <StarRating value={rating} onChange={setRating} />
      {rating > 0 ? (
        <>
          <AppTextInput
            label="A few words"
            optional
            supporting="Shown on the advocate's profile. Leave out private details of your case."
            value={comment}
            onChangeText={setComment}
            maxLength={2000}
            multiline
          />
          <PrimaryButton label="Submit rating" onPress={() => void submit()} loading={sending} disabled={sending} />
        </>
      ) : (
        <Text style={styles.muted}>A new rating replaces any you gave this advocate before.</Text>
      )}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 10 },
  title: { ...LXType.titleSmall, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  error: { ...LXType.bodySmall, color: LX.danger },
});
