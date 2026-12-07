'use client';
import { useCartPageContentController } from './CartPageContent.cart-page-content-controller';
import { renderCartPageContent } from './CartPageContent.cart-page-content-view';

export default function CartPageContent() {
  const model = useCartPageContentController();
  return renderCartPageContent(model);
}
