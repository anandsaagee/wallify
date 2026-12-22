import { MIN_ORDER_AMOUNT, getEligibleFreeItems } from '../data/config';
import { getSaleDiscount } from './sale';

export interface CartItem {
  variantId: string;
  productId: string;
  title: string;
  image: string;
  category: string;
  size: string;
  sizeId: string;
  price: number;
  quantity: number;
  isFreeGift: boolean;
  withFrame: boolean;
  framePrice: number;
}

export interface CartTotals {
  totalPaidItems: number;
  subtotal: number;
  saleDiscount: number;      // amount saved via anniversary sale (0 when not active)
  freeGiftCount: number;
  eligibleFreeGifts: number;
  totalItems: number;
  finalTotal: number;        // subtotal − saleDiscount
  minOrderAmount: number;
  amountToMinOrder: number;
  meetsMinOrder: boolean;
}

/**
 * Compute cart item counts, subtotal, sale discount, and ₹120 minimum-order status.
 */
export function computeCartTotals(cart: readonly CartItem[]): CartTotals {
  const paidItems = cart.filter((item) => !item.isFreeGift);
  const freeItems = cart.filter((item) => item.isFreeGift);

  const totalPaidItems = paidItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = paidItems.reduce(
    (sum, item) => sum + (item.price + (item.withFrame ? item.framePrice : 0)) * item.quantity,
    0
  );
  const freeGiftCount = freeItems.reduce((sum, item) => sum + item.quantity, 0);
  const eligibleFreeGifts = getEligibleFreeItems(totalPaidItems);

  const saleDiscount = getSaleDiscount(subtotal);
  const amountToMinOrder = Math.max(0, MIN_ORDER_AMOUNT - subtotal);

  return {
    totalPaidItems,
    subtotal,
    saleDiscount,
    freeGiftCount,
    eligibleFreeGifts,
    totalItems: totalPaidItems + freeGiftCount,
    finalTotal: subtotal - saleDiscount,
    minOrderAmount: MIN_ORDER_AMOUNT,
    amountToMinOrder,
    meetsMinOrder: subtotal >= MIN_ORDER_AMOUNT,
  };
}
