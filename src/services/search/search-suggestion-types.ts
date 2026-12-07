import type { SearchEntityType } from '@/models/search/SearchDocument';

export type SearchSuggestionKind = 'entity' | 'query';

export type SearchSuggestion = {
  kind: SearchSuggestionKind;
  text: string;
  url?: string;
  entityType?: SearchEntityType;
  imageUrl?: string;
};

export type SearchSuggestResults = {
  query: string;
  suggestions: SearchSuggestion[];
};
