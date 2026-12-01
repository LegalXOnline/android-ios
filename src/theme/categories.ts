/**
 * Colours for the knowledge categories.
 *
 * A categorical palette needs more hues than a brand one has — seven subjects
 * that must be told apart at a glance cannot all be gold. These are the one
 * place in the app with colours outside the generated scheme, and they are
 * here rather than in a service file: mapping an API response is the
 * service's job, deciding what colour it is is the theme's.
 *
 * Every pair is a tone-30 foreground on a tone-90 container, the same
 * relationship the generated roles use, so they sit beside the rest of the
 * design rather than on top of it.
 */

export interface CategoryTone {
  fg: string;
  bg: string;
}

const NEUTRAL: CategoryTone = { fg: '#4A4640', bg: '#E6E2DB' };

/** Know-your-rights categories. */
export const CATEGORY_TONES: Record<string, CategoryTone> = {
  criminal: { fg: '#9B1C31', bg: '#FCE8EC' },
  pocso: { fg: '#8A5100', bg: '#FDEFD9' },
  traffic: { fg: '#164684', bg: '#DAE2FF' },
  cheque_ni_act: { fg: '#755B00', bg: '#F1E1C4' },
  dowry: { fg: '#9B2C6F', bg: '#FBE6F2' },
  consumer: { fg: '#00513A', bg: '#B1F0D5' },
  cyber: { fg: '#5B3A9B', bg: '#EDE7FB' },
};

/** Legal-update categories. */
export const SHORT_CATEGORY_TONES: Record<string, CategoryTone> = {
  property_rent: { fg: '#00513A', bg: '#B1F0D5' },
  family_marriage: { fg: '#9B2C6F', bg: '#FBE6F2' },
  money_consumer: { fg: '#164684', bg: '#DAE2FF' },
  crime_safety: { fg: '#9B1C31', bg: '#FCE8EC' },
  business_compliance: { fg: '#755B00', bg: '#F1E1C4' },
  cyber_online: { fg: '#5B3A9B', bg: '#EDE7FB' },
};

export function categoryTone(category: string): CategoryTone {
  return CATEGORY_TONES[category] ?? NEUTRAL;
}

export function shortCategoryTone(category: string): CategoryTone {
  return SHORT_CATEGORY_TONES[category] ?? NEUTRAL;
}
