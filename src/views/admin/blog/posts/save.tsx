'use client';
import { useBlogPostSaveController } from './save.blog-post-save-controller';
import { renderBlogPostSave } from './save.blog-post-save-view';

import type {
  BlogCategoryOption,
  BlogPostDTO,
  BlogPostSaveProps,
  BlogPostSeoDTO,
  BlogPostStatus,
} from './blog-post-types';

export type { BlogCategoryOption, BlogPostSeoDTO, BlogPostDTO, BlogPostStatus };

export default function BlogPostSave({ defaultValues = null, categories }: BlogPostSaveProps) {
  const model = useBlogPostSaveController({ defaultValues, categories });
  return renderBlogPostSave(model);
}
