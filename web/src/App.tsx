import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { ITEMS_PATH } from './lib/paths';
import { ItemsPage } from './pages/ItemsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductsPage } from './pages/ProductsPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

// Every page renders inside AppLayout (sidebar + content area).
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/orders" replace />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path={ITEMS_PATH} element={<ItemsPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="customers" element={<PlaceholderPage title="Customers" />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
