/**
 * Tipe data yang dipakai bersama oleh komponen client.
 * (Bentuk JSON dari API — Decimal sudah dikonversi ke number.)
 */
import type { OrderStatusValue, PaymentStatusValue } from "@/lib/orders/status";

export type Role = "ADMIN" | "CASHIER";

export interface OrderItemDTO {
  id: number;
  menuId: number;
  name: string;
  variantName: string | null;
  unitPrice: number;
  addonsTotal: number;
  quantity: number;
  lineTotal: number;
  notes: string | null;
  addons: { name: string; price: number }[];
}

export interface PaymentDTO {
  id: string;
  provider: "MIDTRANS" | "SIMULATION" | "CASH";
  status: PaymentStatusValue;
  amount: number;
  isSimulated: boolean;
  paymentType: string | null;
  providerOrderId: string;
  providerTxnId?: string | null;
  hasRedirect?: boolean;
  paidAt: string | null;
  expiresAt?: string | null;
  confirmedBy?: string | null;
  createdAt?: string;
}

export interface StatusLogDTO {
  id: number;
  fromStatus: OrderStatusValue | null;
  toStatus: OrderStatusValue;
  note: string | null;
  actor: string;
  changedBy: string | null;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  status: OrderStatusValue;
  tableId: number;
  tableName: string;
  tableNumber: string;
  customerName: string | null;
  notes: string | null;
  paymentMethod: { code: string; name: string; provider: string };
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  serviceChargePercent: number;
  serviceChargeAmount: number;
  total: number;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  items: OrderItemDTO[];
  payment: PaymentDTO | null;
  payments?: PaymentDTO[];
  statusLogs?: StatusLogDTO[];
}

export interface Paginated<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface MenuVariantDTO {
  id: number;
  name: string;
  priceAdjustment: number;
  isAvailable: boolean;
  isDefault: boolean;
}

export interface MenuAddonDTO {
  id: number;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface CustomerMenuDTO {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  imageUrl: string | null;
  isAvailable: boolean;
  isRecommended: boolean;
  categoryId: number;
  variants: MenuVariantDTO[];
  addons: MenuAddonDTO[];
}

export interface CustomerCategoryDTO {
  id: number;
  name: string;
  slug: string;
}
