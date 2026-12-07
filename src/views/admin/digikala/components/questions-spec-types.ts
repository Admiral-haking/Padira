// DGK exact types (from API response)

export interface DgkAnswerStatus {
  title: string;
  key: 'pending' | 'confirmed' | 'rejected' | string;
}

export interface DgkAnswer {
  id: number;
  body: string;
  files?: unknown[];
  status: DgkAnswerStatus;
  date: string;
}

export interface DgkProduct {
  id: number;
  title: string;
  link: string;
  photo: string;
}

export interface QuestionItem {
  id: number;
  body: string;
  date: string;
  answer?: DgkAnswer | null;
  answer_count: number;
  product: DgkProduct;
  user: string;
}

export interface QuestionsData {
  pager?: { page: number; item_per_page: number; total_pages: number; total_rows: number };
  items: QuestionItem[];
}

export type AnswerKey = 'pending' | 'confirmed' | 'rejected' | null;
