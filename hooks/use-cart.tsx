"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { OrderStatusValue } from "@/lib/orders/status";

export interface LocalCartItem {
  key: string; // gabungan menuId + variantId + sortedAddonIds + notes
  menuId: number;
  menuName: string;
  imageUrl: string | null;
  variantId: number | null;
  variantName: string | null;
  addons: Array<{ id: number; name: string; price: number }>;
  unitPrice: number; // estimasi tampilan cepat; server selalu menghitung ulang saat checkout
  quantity: number;
  notes: string | null;
}

export interface ActiveCustomerOrder {
  orderId: string;
  orderNumber: string;
  status?: OrderStatusValue;
  total?: number;
  itemCount?: number;
  createdAt: string;
}

interface CartContextValue {
  tableToken: string;
  items: LocalCartItem[];
  hydrated: boolean;
  totalItems: number;
  estimatedSubtotal: number;
  /** Hanya pesanan yang sedang dalam proses pada sesi browser ini (tanpa riwayat pesanan selesai). */
  activeOrders: ActiveCustomerOrder[];
  favoriteIds: number[];
  addItem: (item: Omit<LocalCartItem, "key">) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  removeByIndex: (index: number) => void;
  clearCart: () => void;
  countForMenu: (menuId: number) => number;
  recordOrder: (order: { orderId: string; orderNumber: string }) => void;
  removeActiveOrder: (orderId: string) => void;
  syncActiveOrders: () => Promise<void>;
  isFavorite: (menuId: number) => boolean;
  toggleFavorite: (menuId: number) => void;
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
  const activeOrdersSessionKey = `kpg_active_orders_${tableToken}`;
  const legacyHistoryKey = `kpg_orders_${tableToken}`;
  const favoritesKey = "kpg_favorites";

  const [items, setItems] = useState<LocalCartItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<ActiveCustomerOrder[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const persistActiveOrders = useCallback(
    (next: ActiveCustomerOrder[]) => {
      try {
        if (next.length === 0) {
          window.sessionStorage.removeItem(activeOrdersSessionKey);
        } else {
          window.sessionStorage.setItem(activeOrdersSessionKey, JSON.stringify(next));
        }
      } catch {
        // ignore
      }
    },
    [activeOrdersSessionKey],
  );

  const verifyWithServer = useCallback(
    async (list: ActiveCustomerOrder[]) => {
      if (list.length === 0) return;
      try {
        const ids = list.map((o) => o.orderId).join(",");
        const res = await fetch(
          `/api/customer/orders/active?tableToken=${encodeURIComponent(tableToken)}&ids=${encodeURIComponent(ids)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const json = (await res.json()) as { orders?: ActiveCustomerOrder[] };
        const verified = Array.isArray(json.orders) ? json.orders : [];
        setActiveOrders(verified);
        persistActiveOrders(verified);
      } catch {
        // Biarkan data sesi sementara jika sedang offline
      }
    },
    [tableToken, persistActiveOrders],
  );

  useEffect(() => {
    let initialActive: ActiveCustomerOrder[] = [];
    try {
      // Hapus key riwayat lama di localStorage agar tidak ada riwayat tertinggal
      window.localStorage.removeItem(legacyHistoryKey);

      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }

      const rawActive = window.sessionStorage.getItem(activeOrdersSessionKey);
      if (rawActive) {
        const parsedActive = JSON.parse(rawActive);
        if (Array.isArray(parsedActive)) {
          initialActive = parsedActive;
          setActiveOrders(parsedActive);
        }
      }

      const rawFavs = window.localStorage.getItem(favoritesKey);
      if (rawFavs) {
        const parsedFavs = JSON.parse(rawFavs);
        if (Array.isArray(parsedFavs)) {
          setFavoriteIds(parsedFavs.filter((id): id is number => typeof id === "number"));
        }
      }
    } catch {
      // Abaikan bila storage rusak
    } finally {
      setHydrated(true);
    }

    if (initialActive.length > 0) {
      void verifyWithServer(initialActive);
    }
  }, [storageKey, activeOrdersSessionKey, legacyHistoryKey, verifyWithServer]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, hydrated, storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(favoritesKey, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds, hydrated]);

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
      setActiveOrders((prev) => {
        const filtered = prev.filter((o) => o.orderId !== order.orderId);
        const next: ActiveCustomerOrder[] = [
          { ...order, status: "PENDING_PAYMENT" as const, createdAt: new Date().toISOString() },
          ...filtered,
        ].slice(0, 6);
        persistActiveOrders(next);
        return next;
      });
    },
    [persistActiveOrders],
  );

  const removeActiveOrder = useCallback(
    (orderId: string) => {
      setActiveOrders((prev) => {
        const next = prev.filter((o) => o.orderId !== orderId);
        persistActiveOrders(next);
        return next;
      });
    },
    [persistActiveOrders],
  );

  const syncActiveOrders = useCallback(async () => {
    await verifyWithServer(activeOrders);
  }, [activeOrders, verifyWithServer]);

  const isFavorite = useCallback((menuId: number) => favoriteIds.includes(menuId), [favoriteIds]);

  const toggleFavorite = useCallback((menuId: number) => {
    setFavoriteIds((prev) =>
      prev.includes(menuId) ? prev.filter((id) => id !== menuId) : [...prev, menuId],
    );
  }, []);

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
      activeOrders,
      favoriteIds,
      addItem,
      updateQuantity,
      removeItem,
      removeByIndex,
      clearCart,
      countForMenu,
      recordOrder,
      removeActiveOrder,
      syncActiveOrders,
      isFavorite,
      toggleFavorite,
    }),
    [
      tableToken,
      items,
      hydrated,
      totalItems,
      estimatedSubtotal,
      activeOrders,
      favoriteIds,
      addItem,
      updateQuantity,
      removeItem,
      removeByIndex,
      clearCart,
      countForMenu,
      recordOrder,
      removeActiveOrder,
      syncActiveOrders,
      isFavorite,
      toggleFavorite,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus digunakan di dalam CartProvider.");
  return ctx;
}
