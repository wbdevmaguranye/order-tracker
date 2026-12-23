import { create } from 'zustand';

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
}));
