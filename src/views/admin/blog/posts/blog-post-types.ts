export type BlogPostStatus = 'draft' | 'published' | 'archived';

export interface BlogCategoryOption {
  id: string;
  name: string;
  path: string;
  depth: number;
}

export interface BlogPostSeoDTO {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  noindex?: boolean | null;
  ogImageId?: string | null;
  jsonLd?: unknown;
}

export interface BlogPostDTO {
  id?: string;
  title: string;
  slug: string;
  status: BlogPostStatus;
  excerpt?: string | null;
  content: string;
  coverImageId?: string | null;
  categories?: string[];
  tags?: string[];
  authorId?: string | null;
  publishedAt?: string | null;
  seo?: BlogPostSeoDTO | null;
}

export interface BlogPostSaveProps {
  defaultValues?: BlogPostDTO | null;
  categories: BlogCategoryOption[];
}
