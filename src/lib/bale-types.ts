export type MarketplacePurchaseNotification = {
  serviceId: string;
  orderId: string;
  vendorId?: string;
  orderStatus?: string;
  progressState?: string;
  amount: number;
  discount?: number;
  shippingServiceName?: string;
  shippingServiceId?: string;
  customerName?: string;
  customerPhone?: string;
  customerPostalCode?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerHouseNumber?: string;
  customerHouseUnit?: string;
  items: Array<{
    serviceVariantId: string;
    variantId?: unknown;
    title?: string;
    quantity: number;
    src?: string;
    url?: string;
    trackingCode?: string;
    city?: string;
    state?: string;
  }>;
  createdAt?: Date | string;
};

export type BalePhotoMessage = {
  photo: string;
  caption: string;
};

export type BaleInlineKeyboardButton = {
  text: string;
  url?: string;
  callback_data?: string;
};

export type BaleReplyMarkup = {
  inline_keyboard: BaleInlineKeyboardButton[][];
};
