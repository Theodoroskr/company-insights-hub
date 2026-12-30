import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import type { Product, Company, ProductSpeed } from '../types/database';
import type { EntityType } from '../data/cyprusCertificates';
import {
  APOSTILLE_PRICE,
  URGENT_DELIVERY_PRICE,
  COURIER_DELIVERY_PRICE,
  SERVICE_DELIVERY_FEE,
} from '../data/cyprusCertificates';
import { useTenant } from '../lib/tenant';
import { getCountryPricing, priceProduct, priceCertificateOrder, vatForNet } from '../lib/pricing';

/** Compliance screening add-on price (EUR), shown alongside eligible reports */
import { SCREENING_ADDON_PRICE_EUR } from '../lib/pricing';
export { SCREENING_ADDON_PRICE_EUR };

/** Products where ComplyAdvantage screening is bundled in the base price (no add-on shown) */
import { SCREENING_INCLUDED_SLUGS } from '../../supabase/functions/_shared/order-pricing';
export { SCREENING_INCLUDED_SLUGS };

export function isScreeningIncluded(p: { slug?: string }): boolean {
  return !!p.slug && SCREENING_INCLUDED_SLUGS.has(p.slug);
}

/** Determine if a product is eligible for the screening add-on.
 *  Source of truth: product.screening_enabled DB flag. */
export function isScreeningEligible(p: {
  type?: string;
  slug?: string;
  screening_enabled?: boolean | null;
}): boolean {
  if (isScreeningIncluded(p)) return false;
  return p.screening_enabled === true;
}

export interface CartItem {
  id: string; // local uuid: product.id + company.icg_code + speed
  product: Product;
  company: {
    id: string;
    icg_code: string;
    name: string;
    reg_no: string | null;
    slug: string | null;
    country_code: string;
  };
  speedCode: string;
  price: number;
  vatAmount: number;
  /** True when customer ticked the +€45 ComplyAdvantage screening add-on */
  screeningAddon: boolean;
  /** True when this is an upgrade from a previously-purchased report (price = delta only) */
  isUpgrade?: boolean;
  /** Human label like "Upgrade from UK Company Report" */
  upgradeLabel?: string;
  /** API4ALL: true = fresh investigation (Urgent), false = instant archived copy */
  freshInvestigation?: boolean;
}

export interface CertificateCartItem {
  slug: string;
  name: string;
  price: number;
  apostille: boolean;
}

export interface CertificateOrder {
  id: string;
  entityType: EntityType;
  companyName: string;
  regNo: string | null;
  certificates: CertificateCartItem[];
  urgentDelivery: boolean;
  courierDelivery: boolean;
}

/** Prepaid credit bundle added to the cart; credit is granted after payment succeeds */
export interface BundleOrder {
  id: string;
  tier: string;
  name: string;
  pay: number;
  bonus: number;
}

interface CartContextValue {
  items: CartItem[];
  certificateOrders: CertificateOrder[];
  bundleOrders: BundleOrder[];
  addBundle: (bundle: Omit<BundleOrder, 'id'>) => void;
  removeBundle: (id: string) => void;
  addItem: (
    product: Product,
    company: CartItem['company'],
    speedCode?: string,
    opts?: { screeningAddon?: boolean; priceOverride?: number; isUpgrade?: boolean; replacesStandard?: boolean; upgradeLabel?: string; freshInvestigation?: boolean }
  ) => void;
  removeItem: (id: string) => void;
  updateSpeed: (id: string, speedCode: string) => void;
  toggleScreeningAddon: (id: string) => void;
  addCertificateOrder: (order: Omit<CertificateOrder, 'id'>) => void;
  removeCertificateOrder: (id: string) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  totalVat: number;
  grandTotal: number;
  /** Total of all screening add-ons across cart, EUR */
  screeningTotal: number;
}

const CartContext = createContext<CartContextValue>({
  items: [],
  certificateOrders: [],
  bundleOrders: [],
  addBundle: () => {},
  removeBundle: () => {},
  addItem: () => {},
  removeItem: () => {},
  updateSpeed: () => {},
  toggleScreeningAddon: () => {},
  addCertificateOrder: () => {},
  removeCertificateOrder: () => {},
  clearCart: () => {},
  totalItems: 0,
  subtotal: 0,
  totalVat: 0,
  grandTotal: 0,
  screeningTotal: 0,
});

const STORAGE_KEY = 'ch_cart_v1';
const CERT_STORAGE_KEY = 'ch_cert_cart_v1';
const BUNDLE_STORAGE_KEY = 'ch_bundle_cart_v1';

function calcPrice(
  product: Product,
  speedCode: string,
  vatRate: number,
): { price: number; vatAmount: number } {
  const line = priceProduct(product, vatRate, speedCode);
  return { price: line.net, vatAmount: line.vat };
}

function makeId(productId: string, icgCode: string, speedCode: string) {
  return `${productId}__${icgCode}__${speedCode}`;
}

function calcCertOrderTotals(order: CertificateOrder, pricing: ReturnType<typeof getCountryPricing>) {
  const t = priceCertificateOrder(order, pricing);
  return { subtotal: t.subtotal, vat: t.vat };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { tenant } = useTenant();
  const pricing = getCountryPricing(tenant?.slug);
  const vatRate = pricing.vatRate;

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [certificateOrders, setCertificateOrders] = useState<CertificateOrder[]>(() => {
    try {
      const raw = localStorage.getItem(CERT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch {}
  }, [items]);

  useEffect(() => {
    try { localStorage.setItem(CERT_STORAGE_KEY, JSON.stringify(certificateOrders)); } catch {}
  }, [certificateOrders]);

  const [bundleOrders, setBundleOrders] = useState<BundleOrder[]>(() => {
    try {
      const raw = localStorage.getItem(BUNDLE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try { localStorage.setItem(BUNDLE_STORAGE_KEY, JSON.stringify(bundleOrders)); } catch {}
  }, [bundleOrders]);

  const addBundle = useCallback((bundle: Omit<BundleOrder, 'id'>) => {
    setBundleOrders((prev) => {
      if (prev.find((b) => b.tier === bundle.tier)) return prev;
      return [...prev, { ...bundle, id: `bundle_${bundle.tier}` }];
    });
  }, []);

  const removeBundle = useCallback((id: string) => {
    setBundleOrders((prev) => prev.filter((b) => b.id !== id));
  }, []);

  // Recompute report-line VAT when the tenant (and therefore vatRate) changes
  useEffect(() => {
    setItems((prev) =>
      prev.map((item) => {
        const newVat = vatForNet(item.product, item.price, vatRate);
        return newVat === item.vatAmount ? item : { ...item, vatAmount: newVat };
      }),
    );
  }, [vatRate]);

  const addItem = useCallback(
    (
      product: Product,
      company: CartItem['company'],
      speedCode?: string,
      opts?: { screeningAddon?: boolean; priceOverride?: number; isUpgrade?: boolean; replacesStandard?: boolean; upgradeLabel?: string; freshInvestigation?: boolean }
    ) => {
      const speeds: ProductSpeed[] = Array.isArray(product.available_speeds)
        ? (product.available_speeds as ProductSpeed[])
        : [];
      const resolvedSpeed = speedCode ?? speeds[0]?.code ?? 'Normal';
      const idSuffix = opts?.isUpgrade ? '__upgrade' : '';
      const id = makeId(product.id, company.icg_code, resolvedSpeed) + idSuffix;
      const computed = calcPrice(product, resolvedSpeed, vatRate);
      const price = typeof opts?.priceOverride === 'number' ? opts.priceOverride : computed.price;
      const vatAmount = vatForNet(product, price, vatRate);
      const eligible = isScreeningEligible({ type: product.type as string, slug: product.slug, screening_enabled: (product as any).screening_enabled });
      const screeningAddon = !!opts?.screeningAddon && eligible;

      setItems((prev) => {
        if (prev.find((i) => i.id === id)) return prev;
        // If this is an Enhanced UK KYB upgrade, drop any standard uk-company-report
        // line in the cart for the same company — the upgrade replaces it.
        const filtered = opts?.isUpgrade || opts?.replacesStandard
          ? prev.filter(
              (i) =>
                !(
                  i.product.slug === 'uk-company-report' &&
                  i.company.icg_code === company.icg_code
                ),
            )
          : prev;
        return [
          ...filtered,
          {
            id,
            product,
            company,
            speedCode: resolvedSpeed,
            price,
            vatAmount,
            screeningAddon,
            isUpgrade: !!opts?.isUpgrade,
            upgradeLabel: opts?.upgradeLabel,
            freshInvestigation: opts?.freshInvestigation ?? true,
          },
        ];
      });
    },
    [vatRate]
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateSpeed = useCallback((id: string, speedCode: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const newId = makeId(item.product.id, item.company.icg_code, speedCode);
        const { price, vatAmount } = calcPrice(item.product, speedCode, vatRate);
        return { ...item, id: newId, speedCode, price, vatAmount };
      })
    );
  }, [vatRate]);

  const toggleScreeningAddon = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const eligible = isScreeningEligible({
          type: item.product.type as string,
          slug: item.product.slug,
          screening_enabled: (item.product as any).screening_enabled,
        });
        if (!eligible) return item;
        return { ...item, screeningAddon: !item.screeningAddon };
      })
    );
  }, []);

  const addCertificateOrder = useCallback((order: Omit<CertificateOrder, 'id'>) => {
    const id = `cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setCertificateOrders((prev) => [...prev, { ...order, id }]);
  }, []);

  const removeCertificateOrder = useCallback((id: string) => {
    setCertificateOrders((prev) => prev.filter((o) => o.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCertificateOrders([]);
    setBundleOrders([]);
  }, []);

  // Combined totals
  const reportSubtotal = items.reduce((s, i) => s + i.price, 0);
  const reportVat = items.reduce((s, i) => s + i.vatAmount, 0);

  // Screening add-on (€45 per ticked item, no VAT — service line)
  const screeningTotal = items.reduce(
    (s, i) => s + (i.screeningAddon ? SCREENING_ADDON_PRICE_EUR : 0),
    0,
  );

  const certTotals = certificateOrders.reduce(
    (acc, order) => {
      const t = calcCertOrderTotals(order, pricing);
      return { subtotal: acc.subtotal + t.subtotal, vat: acc.vat + t.vat };
    },
    { subtotal: 0, vat: 0 }
  );

  // Credit bundles: no VAT (prepaid account credit)
  const bundleTotal = bundleOrders.reduce((s, b) => s + b.pay, 0);

  const subtotal = reportSubtotal + certTotals.subtotal + screeningTotal + bundleTotal;
  const totalVat = reportVat + certTotals.vat;
  const grandTotal = subtotal + totalVat;

  const totalItems =
    items.length +
    bundleOrders.length +
    certificateOrders.reduce((s, o) => s + o.certificates.length, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        certificateOrders,
        bundleOrders,
        addBundle,
        removeBundle,
        addItem,
        removeItem,
        updateSpeed,
        toggleScreeningAddon,
        addCertificateOrder,
        removeCertificateOrder,
        clearCart,
        totalItems,
        subtotal,
        totalVat,
        grandTotal,
        screeningTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
