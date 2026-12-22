export const DEMO_BCV_RATE = 112.45;
export const IVA_RATE = 0.16;

export type DemoCurrency = 'USD' | 'VES';

export type DemoProductId = 'harina-pan' | 'cafe-500g' | 'aceite-1l';

export type DemoProduct = {
  id: DemoProductId;
  nameKey: string;
  priceUsd: number;
  stock: number;
};

export type DemoCartLine = {
  productId: DemoProductId;
  quantity: number;
};

export type DemoCartTotals = {
  subtotalUsd: number;
  ivaUsd: number;
  totalUsd: number;
  subtotalVes: number;
  ivaVes: number;
  totalVes: number;
};

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: 'harina-pan', nameKey: 'landing.pos.productHarina', priceUsd: 1.2, stock: 24 },
  { id: 'cafe-500g', nameKey: 'landing.pos.productCafe', priceUsd: 4.5, stock: 8 },
  { id: 'aceite-1l', nameKey: 'landing.pos.productAceite', priceUsd: 3.8, stock: 2 },
];

export const INITIAL_DEMO_CART: DemoCartLine[] = [
  { productId: 'harina-pan', quantity: 2 },
  { productId: 'cafe-500g', quantity: 1 },
  { productId: 'aceite-1l', quantity: 1 },
];

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function addDemoProduct(cart: DemoCartLine[], productId: DemoProductId): DemoCartLine[] {
  const existing = cart.find((line) => line.productId === productId);
  if (!existing) return [...cart, { productId, quantity: 1 }];
  return cart.map((line) =>
    line.productId === productId ? { ...line, quantity: line.quantity + 1 } : line,
  );
}

export function cartTotals(cart: DemoCartLine[], rate: number): DemoCartTotals {
  const subtotalUsd = roundMoney(
    cart.reduce((sum, line) => {
      const product = DEMO_PRODUCTS.find((item) => item.id === line.productId);
      return sum + (product?.priceUsd ?? 0) * line.quantity;
    }, 0),
  );
  const ivaUsd = roundMoney(subtotalUsd * IVA_RATE);
  const totalUsd = roundMoney(subtotalUsd + ivaUsd);

  return {
    subtotalUsd,
    ivaUsd,
    totalUsd,
    subtotalVes: roundMoney(subtotalUsd * rate),
    ivaVes: roundMoney(ivaUsd * rate),
    totalVes: roundMoney(totalUsd * rate),
  };
}

export function formatDemoMoney(amount: number, currency: DemoCurrency): string {
  const formatted = amount.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === 'USD' ? `$${formatted}` : `Bs. ${formatted}`;
}

export function productById(productId: DemoProductId): DemoProduct {
  const product = DEMO_PRODUCTS.find((item) => item.id === productId);
  if (!product) {
    throw new Error(`Unknown demo product: ${productId}`);
  }
  return product;
}
