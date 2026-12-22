import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const { MIN_ORDER_AMOUNT, SIZES, getFramePrice } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { computeCartTotals } = loadTsModule(path.join(ROOT, 'src/utils/cartTotals.ts'));

function makeItem({ sizeId = 'A4', quantity = 1, withFrame = false, isFreeGift = false } = {}) {
  const size = SIZES.find((s) => s.id === sizeId) ?? SIZES[2];
  const framePrice = withFrame ? (getFramePrice(sizeId) ?? 0) : 0;
  return {
    variantId: `${isFreeGift ? 'free-' : ''}p1-${sizeId}-${withFrame ? 'framed' : 'poster'}`,
    productId: 'p1',
    title: 'Sample Poster',
    image: '/assets/anime/anime-001.webp',
    category: 'Anime',
    size: size.label,
    sizeId,
    price: isFreeGift ? 0 : size.price,
    quantity,
    isFreeGift,
    withFrame,
    framePrice,
  };
}

test('MIN_ORDER_AMOUNT is 120 rupees', () => {
  assert.equal(MIN_ORDER_AMOUNT, 120);
});

test('computeCartTotals enforces 120 rupee minimum order threshold and calculates shortfall', () => {
  const emptyTotals = computeCartTotals([]);
  assert.equal(emptyTotals.subtotal, 0);
  assert.equal(emptyTotals.minOrderAmount, 120);
  assert.equal(emptyTotals.amountToMinOrder, 120);
  assert.equal(emptyTotals.meetsMinOrder, false);

  // 1 x A4 (₹70) -> ₹50 short of ₹120
  const oneA4 = computeCartTotals([makeItem({ sizeId: 'A4', quantity: 1 })]);
  assert.equal(oneA4.subtotal, 70);
  assert.equal(oneA4.amountToMinOrder, 50);
  assert.equal(oneA4.meetsMinOrder, false);

  // 3 x A5 (₹105) -> ₹15 short of ₹120
  const threeA5 = computeCartTotals([makeItem({ sizeId: 'A5', quantity: 3 })]);
  assert.equal(threeA5.subtotal, 105);
  assert.equal(threeA5.amountToMinOrder, 15);
  assert.equal(threeA5.meetsMinOrder, false);

  // A4 + A5 + A6 (70 + 35 + 19 = ₹124) -> meets ₹120 poster value even if sale discount applies
  const mixed = computeCartTotals([
    makeItem({ sizeId: 'A4', quantity: 1 }),
    makeItem({ sizeId: 'A5', quantity: 1 }),
    makeItem({ sizeId: 'A6', quantity: 1 }),
  ]);
  assert.equal(mixed.subtotal, 124);
  assert.equal(mixed.amountToMinOrder, 0);
  assert.equal(mixed.meetsMinOrder, true);

  // 1 x A3 (₹145) -> meets ₹120
  const oneA3 = computeCartTotals([makeItem({ sizeId: 'A3', quantity: 1 })]);
  assert.equal(oneA3.subtotal, 145);
  assert.equal(oneA3.amountToMinOrder, 0);
  assert.equal(oneA3.meetsMinOrder, true);

  // Framed A5 (35 + 299 = ₹334) -> meets ₹120
  const framedA5 = computeCartTotals([makeItem({ sizeId: 'A5', quantity: 1, withFrame: true })]);
  assert.equal(framedA5.subtotal, 334);
  assert.equal(framedA5.meetsMinOrder, true);

  // Free gifts do not count toward paid ₹120 minimum
  const onlyFree = computeCartTotals([makeItem({ sizeId: 'A4', quantity: 1, isFreeGift: true })]);
  assert.equal(onlyFree.subtotal, 0);
  assert.equal(onlyFree.amountToMinOrder, 120);
  assert.equal(onlyFree.meetsMinOrder, false);
});

test('Checkout bag displays minimum 120 order status and blocks submission below minimum', () => {
  const checkoutSrc = fs.readFileSync(path.join(ROOT, 'src/components/Checkout.tsx'), 'utf8');
  assert.ok(checkoutSrc.includes('totals.minOrderAmount'), 'Checkout must display minOrderAmount');
  assert.ok(checkoutSrc.includes('totals.amountToMinOrder'), 'Checkout must display remaining amount needed');
  assert.ok(checkoutSrc.includes('!totals.meetsMinOrder'), 'Checkout must guard UI and CTA on meetsMinOrder');
  assert.ok(
    checkoutSrc.includes('disabled={paidItems.length === 0 || !totals.meetsMinOrder}'),
    'Checkout button must be disabled below ₹120 minimum'
  );
  assert.ok(
    checkoutSrc.includes('if (paidItems.length === 0 || !totals.meetsMinOrder)'),
    'handleSubmit must guard against submitting below ₹120 minimum'
  );
});
