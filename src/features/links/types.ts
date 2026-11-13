export type LinkCategory = 'video' | 'article' | 'code' | 'social' | 'shopping' | 'music' | 'docs' | 'other';

export interface SavedLink {
  id: string;
  url: string;
  title: string;
  description: string;
  tags: string[];
  pinned: boolean;
  siteName?: string;
  author?: string;
  category?: LinkCategory;
  createdAt: number;
}
