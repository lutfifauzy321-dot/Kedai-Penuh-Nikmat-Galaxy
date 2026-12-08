"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface LocalCartItem {
  key: string; // gabungan menuId + variantId + sortedAddonIds + notes
  menuId: number;
  menuName: string;
  imageUrl: string | null;
  variantId: number | null;
  variantName: string | null;
  addons: Array<{ id: number; name: string; price: number }>;
  unitPrice: number; // hanya untuk estimasi tampilan cepat; server selalu menghitung ulang saat checkout
  quantity: number;
  notes: string | null;
}

export interface RecentCustomerOrder {
  orderId: string;
  orderNumber: string;
  createdAt: string;
}

interface CartContextValue {
  tableToken: string;
  items: LocalCartItem[];
  hydrated: boolean;
  totalItems: number;
  estimatedSubtotal: number;
  recentOrders: RecentCustomerOrder[];
  addItem: (item: Omit<LocalCartItem, "key">) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  removeByIndex: (index: number) => void;
  clearCart: () => void;
  countForMenu: (menuId: number) => number;
  recordOrder: (order: { orderId: string; orderNumber: string }) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function buildCartItemKey(item: {
  menuId: number;
  variantId: number | null;
  addons: Array<{ id: number }>;
  notes: string | null;
}) {
  const addonPart = [...item.addons]
    .map((a) => a.id)
    .sort((a, b) => a - b)
    .join(",");
  const notePart = (item.notes ?? "").trim().toLowerCase();
  return `${item.menuId}:${item.variantId ?? 0}:${addonPart}:${notePart}`;
}

export function CartProvider({
  tableToken,
  children,
}: {
  tableToken: string;
  children: React.ReactNode;
}) {
  const storageKey = `kpg_cart_${tableToken}`;
  const ordersKey = `kpg_orders_${tableToken}`;

  const [items, setItems] = useState<LocalCartItem[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentCustomerOrder[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const rawOrders = window.localStorage.getItem(ordersKey);
      if (rawOrders) {
        const parsedOrders = JSON.parse(rawOrders);
        if (Array.isArray(parsedOrders)) setRecentOrders(parsedOrders);
      }
    } catch {
      // Abaikan bila localStorage rusak
    } finally {
      setHydrated(true);
    }
  }, [storageKey, ordersKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Abaikan kuota penuh
    }
  }, [items, hydrated, storageKey]);

  const addItem = useCallback((incoming: Omit<LocalCartItem, "key">) => {
    const key = buildCartItemKey(incoming);
    setItems((prev) => {
      const idx = prev.findIndex((p) => p.key === key);
      if (idx === -1) {
        return [...prev, { ...incoming, key }];
      }
      const next = [...prev];
      const current = next[idx]!;
      next[idx] = {
        ...current,
        quantity: Math.min(50, current.quantity + incoming.quantity),
      };
      return next;
    });
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) return prev.filter((p) => p.key !== key);
      return prev.map((p) => (p.key === key ? { ...p, quantity: Math.min(50, quantity) } : p));
    });
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((p) => p.key !== key));
  }, []);

  const removeByIndex = useCallback((index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const countForMenu = useCallback(
    (menuId: number) =>
      items.reduce((sum, it) => (it.menuId === menuId ? sum + it.quantity : sum), 0),
    [items],
  );

  const recordOrder = useCallback(
    (order: { orderId: string; orderNumber: string }) => {
      setRecentOrders((prev) => {
        const filtered = prev.filter((o) => o.orderId !== order.orderId);
        const next = [
          { ...order, createdAt: new Date().toISOString() },
          ...filtered,
        ].slice(0, 8);
        try {
          window.localStorage.setItem(ordersKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [ordersKey],
  );

  const totalItems = useMemo(
    () => items.reduce((sum, it) => sum + it.quantity, 0),
    [items],
  );

  const estimatedSubtotal = useMemo(
    () =>
      items.reduce((sum, it) => {
        const addonSum = it.addons.reduce((s, a) => s + a.price, 0);
        return sum + (it.unitPrice + addonSum) * it.quantity;
      }, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      tableToken,
      items,
      hydrated,
      totalItems,
      estimatedSubtotal,
      recentOrders,
      addItem,
      updateQuantity,
      removeItem,
      removeByIndex,
      clearCart,
      countForMenu,
      recordOrder,
    }),
    [
      tableToken,
      items,
      hydrated,
      totalItems,
      estimatedSubtotal,
      recentOrders,
      addItem,
      updateQuantity,
      removeItem,
      removeByIndex,
      clearCart,
      countForMenu,
      recordOrder,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus digunakan di dalam CartProvider.");
  return ctx;
}
