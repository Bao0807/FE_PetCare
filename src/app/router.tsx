import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Container, RouteErrorFallback, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import { RequireCustomerAuth } from '@features/account/components/RequireCustomerAuth';
import { AppLayout } from './AppLayout';

const DashboardGuard = lazy(() =>
  import('@features/dashboard/components/DashboardGuard').then((m) => ({
    default: m.DashboardGuard,
  }))
);
const DashboardLayout = lazy(() =>
  import('@features/dashboard/components/DashboardLayout').then((m) => ({
    default: m.DashboardLayout,
  }))
);

const HomePage = lazy(() => import('@features/home/HomePage'));
const JournalListPage = lazy(() => import('@features/journal/JournalListPage'));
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
const AccountLayout = lazy(() =>
  import('@features/account/components/AccountLayout').then((m) => ({ default: m.AccountLayout }))
);
const AccountProfilePage = lazy(() => import('@features/account/pages/AccountProfilePage'));
const AccountNotificationsPage = lazy(() => import('@features/account/pages/AccountNotificationsPage'));
const CustomerChatPage = lazy(() => import('@features/support-chat/CustomerChatPage'));
const SupportInboxPage = lazy(() => import('@features/support-chat/SupportInboxPage'));
const AccountPetsPage = lazy(() => import('@features/account/pages/AccountPetsPage'));
const AccountOrdersPage = lazy(() => import('@features/account/pages/AccountOrdersPage'));
const AccountBookingsPage = lazy(() => import('@features/account/pages/AccountBookingsPage'));
const AffiliatePage = lazy(() => import('@features/affiliate/AffiliatePage'));
const CampaignLandingPage = lazy(() => import('@features/campaigns/CampaignLandingPage'));
const StaffGuard = lazy(() =>
  import('@features/staff-checkin/StaffGuard').then((m) => ({ default: m.StaffGuard }))
);
const StaffCheckinPage = lazy(() => import('@features/staff-checkin/StaffCheckinPage'));
const DashboardOverviewPage = lazy(
  () => import('@features/dashboard/overview/DashboardOverviewPage')
);
const AdminOrdersPage = lazy(() => import('@features/dashboard/orders/OrdersPage'));
const AdminProductsPage = lazy(() => import('@features/dashboard/catalog/ProductsPage'));
const AdminServicesPage = lazy(() => import('@features/dashboard/catalog/ServicesPage'));
const AdminUsersPage = lazy(() => import('@features/dashboard/users/UsersPage'));
const PromotionsPage = lazy(() => import('@features/dashboard/promotions/PromotionsPage'));
const AdminVouchersPage = lazy(() => import('@features/dashboard/vouchers/VouchersPage'));
const AdminMarketingPage = lazy(() => import('@features/dashboard/marketing/MarketingPage'));
const AdminAuditLogsPage = lazy(() => import('@features/dashboard/security/AuditLogsPage'));
const NotFoundPage = lazy(() => import('@features/not-found/NotFoundPage'));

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
    errorElement: <RouteErrorFallback />,
    children: [
      { path: ROUTES.HOME, element: withSuspense(<HomePage />) },
      { path: ROUTES.PRODUCTS, element: withSuspense(<ProductListPage />) },
      { path: ROUTES.PRODUCT_DETAIL, element: withSuspense(<ProductDetailPage />) },
      { path: ROUTES.SERVICES, element: withSuspense(<ServiceListPage />) },
      { path: ROUTES.SERVICE_DETAIL, element: withSuspense(<ServiceDetailPage />) },
      { path: ROUTES.JOURNAL, element: withSuspense(<JournalListPage />) },
      { path: ROUTES.BOOKING, element: withSuspense(<BookingPage />) },
      { path: ROUTES.BRANCHES, element: withSuspense(<StoreLocatorPage />) },
      { path: ROUTES.BRANCH_DETAIL, element: withSuspense(<BranchDetailPage />) },
      {
        path: ROUTES.CART,
        element: (
          <RequireCustomerAuth>
            {withSuspense(<CartPage />)}
          </RequireCustomerAuth>
        ),
      },
      {
        path: ROUTES.CHECKOUT,
        element: (
          <RequireCustomerAuth>
            {withSuspense(<CheckoutPage />)}
          </RequireCustomerAuth>
        ),
      },
      { path: ROUTES.VNPAY_RETURN, element: withSuspense(<VnpayReturnPage />) },
      { path: ROUTES.LOGIN, element: withSuspense(<LoginPage />) },
      { path: ROUTES.REGISTER, element: withSuspense(<RegisterPage />) },
      {
        path: ROUTES.ACCOUNT,
        element: withSuspense(<AccountLayout />),
        children: [
          { index: true, element: withSuspense(<AccountProfilePage />) },
          { path: 'thong-bao', element: withSuspense(<AccountNotificationsPage />) },
          { path: 'tin-nhan', element: withSuspense(<CustomerChatPage />) },
          { path: 'thu-cung', element: withSuspense(<AccountPetsPage />) },
          { path: 'don-hang', element: withSuspense(<AccountOrdersPage />) },
          { path: 'lich-hen', element: withSuspense(<AccountBookingsPage />) },
          { path: 'affiliate', element: withSuspense(<AffiliatePage />) },
          { path: '*', element: <Navigate to={ROUTES.ACCOUNT} replace /> },
        ],
      },
      { path: '/affiliate', element: <Navigate to={ROUTES.AFFILIATE} replace /> },
      { path: ROUTES.CAMPAIGN_COMBO, element: withSuspense(<CampaignLandingPage />) },
      {
        path: ROUTES.STAFF_CHECKIN,
        element: withSuspense(<StaffGuard />),
        children: [{ index: true, element: withSuspense(<StaffCheckinPage />) }],
      },
      {
        path: ROUTES.STAFF_ORDERS,
        element: withSuspense(<StaffGuard />),
        children: [{ index: true, element: withSuspense(<AdminOrdersPage counter />) }],
      },
      {
        path: ROUTES.STAFF_MESSAGES,
        element: withSuspense(<StaffGuard />),
        children: [{ index: true, element: withSuspense(<SupportInboxPage />) }],
      },
      { path: '*', element: withSuspense(<NotFoundPage />) },
    ],
  },
  {
    path: ROUTES.ADMIN_DASHBOARD,
    errorElement: <RouteErrorFallback />,
    element: withSuspense(<DashboardGuard />),
    children: [
      {
        element: withSuspense(<DashboardLayout />),
        children: [
          { index: true, element: withSuspense(<DashboardOverviewPage />) },
          { path: 'orders', element: withSuspense(<AdminOrdersPage />) },
          { path: 'tin-nhan', element: withSuspense(<SupportInboxPage />) },
          { path: 'products', element: withSuspense(<AdminProductsPage />) },
          { path: 'services', element: withSuspense(<AdminServicesPage />) },
          { path: 'users', element: withSuspense(<AdminUsersPage />) },
          { path: 'khuyen-mai', element: withSuspense(<PromotionsPage />) },
          { path: 'vouchers', element: withSuspense(<AdminVouchersPage />) },
          { path: 'marketing', element: withSuspense(<AdminMarketingPage />) },
          { path: 'audit-logs', element: withSuspense(<AdminAuditLogsPage />) },
          { path: '*', element: <Navigate to={ROUTES.ADMIN_DASHBOARD} replace /> },
        ],
      },
    ],
  },
]);
