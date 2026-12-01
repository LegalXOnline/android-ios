export interface ArticlePayload {
  id: string;
  title: string;
  category: string;
  author: string;
  readingTime: string;
  publishedDate: string;
  heroImageUrl: string | null;
  teaser: string;
  body: string;
  sources: string[];
  isFeatured?: boolean;
  isTrending?: boolean;
  isBookmarked?: boolean;
}

export const KNOWLEDGE_CATEGORIES = [
  'All',
  'My Feed',
  'Cyber',
  'Traffic',
  'POCSO',
  'Property',
  'Corporate',
] as const;



