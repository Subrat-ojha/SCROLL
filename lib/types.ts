export type Reference = {
  title: string;
  url: string;
  publisher?: string;
};

export type Fact = {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  detail: string | null;
  example: string | null;
  references: Reference[];
  createdAt: string;
  bookmarked?: boolean;
};

export type FeedPage = {
  facts: Fact[];
  nextCursor: string | null;
  remaining: number;
};

export type WikiTopic = {
  category: string;
  title: string;
};
