export type StateOption = {
  code: number;
  title: string;
  cities: Array<{ code: number; title: string }>;
};

export type BoxOption = { pk: number; title: string };
export type ShopOption = { id: string; title: string };
export type KioskOption = { pk: number; company: string; address: string };

export type TapinOptions = {
  states: StateOption[];
  boxes: BoxOption[];
  shops: ShopOption[];
  warnings?: string[];
};

export type TapinOptionsResponse = {
  data?: TapinOptions;
  error?: string;
};

export type TapinKiosksResponse = {
  data?: { list?: KioskOption[] };
  error?: string;
};

export type TapinQuoteResponse = {
  data?: Record<string, number>;
  error?: string;
};
