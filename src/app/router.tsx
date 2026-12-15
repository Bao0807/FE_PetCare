import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { Container, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import { AppLayout } from './AppLayout';

const AdminGuard = lazy(() =>
  import('@features/admin-portal/components/AdminGuard').then((m) => ({ default: m.AdminGuard }))
);
const AdminLayout = lazy(() =>
  import('@features/admin-portal/components/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);

const HomePage = lazy(() => import('@features/home/HomePage'));
const ProductListPage = lazy(() => import('@features/catalog/ProductListPage'));
const ProductDetailPage = lazy(() => import('@features/catalog/ProductDetailPage'));
const ServiceListPage = lazy(() => import('@features/catalog/ServiceListPage'));
const ServiceDetailPage = lazy(() => import('@features/catalog/ServiceDetailPage'));
const BookingPage = lazy(() => import('@features/booking/BookingPage'));
const StoreLocatorPage = lazy(() => import('@features/branches/StoreLocatorPage'));
const BranchDetailPage = lazy(() => import('@features/branches/BranchDetailPage'));
const CartPage = lazy(() => import('@features/cart-checkout/CartPage'));
const CheckoutPage = lazy(() => import('@features/cart-checkout/CheckoutPage'));
const VnpayReturnPage = lazy(() => import('@features/cart-checkout/VnpayReturnPage'));
const LoginPage = lazy(() => import('@features/account/LoginPage'));
const RegisterPage = lazy(() => import('@features/account/RegisterPage'));
const AccountOrdersPage = lazy(() => import('@features/account/AccountOrdersPage'));
const AffiliatePage = lazy(() => import('@features/affiliate/AffiliatePage'));
const CampaignLandingPage = lazy(() => import('@features/campaigns/CampaignLandingPage'));
const StaffCheckinPage = lazy(() => import('@features/staff-checkin/StaffCheckinPage'));
const AdminOverviewPage = lazy(() => import('@features/admin-portal/pages/AdminOverviewPage'));
const AdminOrdersPage = lazy(() => import('@features/admin-portal/pages/AdminOrdersPage'));
const AdminProductsPage = lazy(() => import('@features/admin-portal/pages/AdminProductsPage'));
const AdminServicesPage = lazy(() => import('@features/admin-portal/pages/AdminServicesPage'));
const AdminVouchersPage = lazy(() => import('@features/admin-portal/pages/AdminVouchersPage'));
const AdminMarketingPage = lazy(() => import('@features/admin-portal/pages/AdminMarketingPage'));

function PageFallback() {
  return (
    <Container className="py-10 space-y-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-72 w-full" />
        ))}
      </div>
    </Container>
  );
}

function withSuspense(node: JSX.Element) {
  return <Suspense fallback={<PageFallback />}>{node}</Suspense>;
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: ROUTES.HOME, element: withSuspense(<HomePage />) },
      { path: ROUTES.PRODUCTS, element: withSuspense(<ProductListPage />) },
      { path: ROUTES.PRODUCT_DETAIL, element: withSuspense(<ProductDetailPage />) },
      { path: ROUTES.SERVICES, element: withSuspense(<ServiceListPage />) },
      { path: ROUTES.SERVICE_DETAIL, element: withSuspense(<ServiceDetailPage />) },
      { path: ROUTES.BOOKING, element: withSuspense(<BookingPage />) },
      { path: ROUTES.BRANCHES, element: withSuspense(<StoreLocatorPage />) },
      { path: ROUTES.BRANCH_DETAIL, element: withSuspense(<BranchDetailPage />) },
      { path: ROUTES.CART, element: withSuspense(<CartPage />) },
      { path: ROUTES.CHECKOUT, element: withSuspense(<CheckoutPage />) },
      { path: ROUTES.VNPAY_RETURN, element: withSuspense(<VnpayReturnPage />) },
      { path: ROUTES.LOGIN, element: withSuspense(<LoginPage />) },
      { path: ROUTES.REGISTER, element: withSuspense(<RegisterPage />) },
      { path: ROUTES.ACCOUNT_ORDERS, element: withSuspense(<AccountOrdersPage />) },
      { path: ROUTES.AFFILIATE, element: withSuspense(<AffiliatePage />) },
      { path: ROUTES.CAMPAIGN_COMBO, element: withSuspense(<CampaignLandingPage />) },
      { path: ROUTES.STAFF_CHECKIN, element: withSuspense(<StaffCheckinPage />) },
    ],
  },
  {
    path: ROUTES.ADMIN_DASHBOARD,
    element: withSuspense(<AdminGuard />),
    children: [
      {
        element: withSuspense(<AdminLayout />),
        children: [
          { index: true, element: withSuspense(<AdminOverviewPage />) },
          { path: 'orders', element: withSuspense(<AdminOrdersPage />) },
          { path: 'products', element: withSuspense(<AdminProductsPage />) },
          { path: 'services', element: withSuspense(<AdminServicesPage />) },
          { path: 'vouchers', element: withSuspense(<AdminVouchersPage />) },
          { path: 'marketing', element: withSuspense(<AdminMarketingPage />) },
        ],
      },
    ],
  },
]);
