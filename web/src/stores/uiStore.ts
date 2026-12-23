import { create } from 'zustand';
import type { AddressInput, CustomerOption, SelectedOrder } from '../api/types';

// A line of the order being written: the product as it was found (with today's price), and the quantity
// as it's typed.
export interface DraftLine {
  productId: number;
  name: string;
  sku: string;
  price: number;
  quantity: string;
}

// The new order being written. Kept here, not in the page, so it's still there after a visit to another
// page (a reload loses it: the page asks first).
export interface OrderDraft {
  customer: CustomerOption | null;
  lines: DraftLine[];
  address: AddressInput | null;   // null: none yet (it can be added once the order's placed)
}

export const emptyDraft: OrderDraft = { customer: null, lines: [], address: null };
export const isEmptyDraft = (d: OrderDraft) => !d.customer && d.lines.length === 0 && !d.address;

interface UiState {
  pageSize: number;                        // state
  setPageSize: (size: number) => void;     // action

  // The order highlighted in the orders table. Kept here rather than in the page,
  // so it is still highlighted when you come back from that order's details.
  selectedOrderId: number | null;
  selectOrder: (id: number | null) => void;

  // The same for the item list (an order line's id).
  selectedItemId: number | null;
  selectItem: (id: number | null) => void;

  // And for the product and customer lists.
  selectedProductId: number | null;
  selectProduct: (id: number | null) => void;
  selectedCustomerId: number | null;
  selectCustomer: (id: number | null) => void;

  // The orders ticked for a bulk status change, and the filters they were ticked under (useOrders'
  // filterKey). They stay ticked across pages and a visit to an order; under other filters the list
  // shows none ticked, so a change never reaches an order ticked under a filter no longer in view.
  // With their statuses, not just ids, so the bulk bar knows the status of ticked orders on other pages.
  checkedOrders: { filter: string; orders: SelectedOrder[] };
  setCheckedOrders: (filter: string, orders: SelectedOrder[]) => void;

  // The new order being written (see OrderDraft).
  orderDraft: OrderDraft;
  setOrderDraft: (update: (draft: OrderDraft) => OrderDraft) => void;
}

export const useUiStore = create<UiState>(set => ({
  pageSize: 20,
  setPageSize: size => set({ pageSize: size }),

  selectedOrderId: null,
  selectOrder: id => set({ selectedOrderId: id }),

  selectedItemId: null,
  selectItem: id => set({ selectedItemId: id }),

  selectedProductId: null,
  selectProduct: id => set({ selectedProductId: id }),

  selectedCustomerId: null,
  selectCustomer: id => set({ selectedCustomerId: id }),

  checkedOrders: { filter: '', orders: [] },
  setCheckedOrders: (filter, orders) => set({ checkedOrders: { filter, orders } }),

  orderDraft: emptyDraft,
  setOrderDraft: update => set(s => ({ orderDraft: update(s.orderDraft) })),
}));
