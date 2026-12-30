import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HelmetProvider } from "react-helmet-async";

// Cart + currency context
import { CartProvider } from "./contexts/CartContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";

// Route Guards
import { ProtectedRoute, AdminRoute } from "./components/auth/RouteGuards";

// Public pages
import HomePage from "./pages/HomePage";
const SearchResultsPage = lazy(() => import("./pages/SearchResultsPage"));
const CompanyProfilePage = lazy(() => import("./pages/CompanyProfilePage"));
const CompanyBrowseByLetterPage = lazy(() => import("./pages/CompanyBrowseByLetterPage"));
const ProductLandingPage = lazy(() => import("./pages/ProductLandingPage"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const CertificatesPage = lazy(() => import("./pages/CertificatesPage"));
const UkLandingPage = lazy(() => import("./pages/UkLandingPage"));
const ReportAdvisorPage = lazy(() => import("./pages/ReportAdvisorPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const CheckoutDetailsPage = lazy(() => import("./pages/CheckoutDetailsPage"));
const CheckoutPaymentPage = lazy(() => import("./pages/CheckoutPaymentPage"));
const CheckoutSuccessPage = lazy(() => import("./pages/CheckoutSuccessPage"));
const GuestOrderPage = lazy(() => import("./pages/GuestOrderPage"));
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const Api4AllPage = lazy(() => import("./pages/Api4AllPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const CountryDashboardPage = lazy(() => import("./pages/CountryDashboardPage"));

// Account pages
const AccountDashboard = lazy(() => import("./pages/account/AccountDashboard"));
const AccountOrdersPage = lazy(() => import("./pages/account/AccountOrdersPage"));
const AccountOrderDetailPage = lazy(() => import("./pages/account/AccountOrderDetailPage"));
const AccountReportViewPage = lazy(() => import("./pages/account/AccountReportViewPage"));
const AccountDownloadsPage = lazy(() => import("./pages/account/AccountDownloadsPage"));
const AccountMonitoringPage = lazy(() => import("./pages/account/AccountMonitoringPage"));
const AccountProfilePage = lazy(() => import("./pages/account/AccountProfilePage"));
const AccountInvoicesPage = lazy(() => import("./pages/account/AccountInvoicesPage"));
const AccountSavedPage = lazy(() => import("./pages/account/AccountSavedPage"));
const AccountBillingPage = lazy(() => import("./pages/account/AccountBillingPage"));
const AdminBillingPage = lazy(() => import("./pages/admin/AdminBillingPage"));

// Admin pages
const AdminContactPage = lazy(() => import("./pages/admin/AdminContactPage"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminOrdersPage = lazy(() => import("./pages/admin/AdminOrdersPage"));
const AdminOrderStatusPage = lazy(() => import("./pages/admin/AdminOrderStatusPage"));
const AdminOrderDetailPage = lazy(() => import("./pages/admin/AdminOrderDetailPage"));
const AdminFulfillmentPage = lazy(() => import("./pages/admin/AdminFulfillmentPage"));
const AdminProductsPage = lazy(() => import("./pages/admin/AdminProductsPage"));
const AdminCustomersPage = lazy(() => import("./pages/admin/AdminCustomersPage"));
const AdminPromoCodesPage = lazy(() => import("./pages/admin/AdminPromoCodesPage"));
const AdminSourceHealthPage = lazy(() => import("./pages/admin/AdminSourceHealthPage"));
const AdminPricingHealthPage = lazy(() => import("./pages/admin/AdminPricingHealthPage"));
const AdminCertificatesPage = lazy(() => import("./pages/admin/AdminCertificatesPage"));
const AdminAuditLogsPage = lazy(() => import("./pages/admin/AdminAuditLogsPage"));
const AdminSettingsPage = lazy(() => import("./pages/admin/AdminSettingsPage"));
const AdminTenantsPage = lazy(() => import("./pages/admin/AdminTenantsPage"));
const AdminRolesPage = lazy(() => import("./pages/admin/AdminRolesPage"));
const AdminRiskReviewPage = lazy(() => import("./pages/admin/AdminRiskReviewPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
import RecoveryRedirect from "./components/auth/RecoveryRedirect";

// Dev-only tenant switcher (visible on localhost / lovable.app preview)
import TenantSwitcher from "./components/dev/TenantSwitcher";

const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <CurrencyProvider>
      <CartProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <TenantSwitcher />
          <BrowserRouter>
            <RecoveryRedirect />
            <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
<Routes>
              {/* ── Public ── */}
              <Route path="/" element={<HomePage />} />
              <Route path="/company/search" element={<SearchResultsPage />} />
              <Route path="/search" element={<SearchResultsPage />} />
              <Route path="/report" element={<ProductLandingPage />} />
              <Route path="/company-set-up" element={<Navigate to="/" replace />} />
              <Route path="/business-name-approval" element={<Navigate to="/" replace />} />
              <Route path="/company/:slug" element={<CompanyProfilePage />} />
              <Route path="/companies/:letter" element={<CompanyBrowseByLetterPage />} />
              <Route path="/country/:code" element={<CountryDashboardPage />} />

              {/* ── Static pages ── */}
              <Route path="/about" element={<AboutPage />} />
              <Route path="/api4all" element={<Api4AllPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/report-advisor" element={<ReportAdvisorPage />} />
              <Route path="/certificates" element={<CertificatesPage />} />
              <Route path="/uk" element={<UkLandingPage />} />

              {/* ── Cart & Checkout ── */}
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<Navigate to="/cart" replace />} />
              <Route path="/checkout/details" element={<CheckoutDetailsPage />} />
              <Route path="/checkout/payment" element={<CheckoutPaymentPage />} />
              <Route path="/checkout/success" element={<CheckoutSuccessPage />} />
              <Route path="/order/:token" element={<GuestOrderPage />} />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* ── Protected: Account ── */}
              <Route path="/account" element={<ProtectedRoute><AccountDashboard /></ProtectedRoute>} />
              <Route path="/account/profile" element={<ProtectedRoute><AccountProfilePage /></ProtectedRoute>} />
              <Route path="/account/orders" element={<ProtectedRoute><AccountOrdersPage /></ProtectedRoute>} />
              <Route path="/account/orders/:id" element={<ProtectedRoute><AccountOrderDetailPage /></ProtectedRoute>} />
              <Route path="/account/reports/:itemId" element={<ProtectedRoute><AccountReportViewPage /></ProtectedRoute>} />
              <Route path="/account/invoices" element={<ProtectedRoute><AccountInvoicesPage /></ProtectedRoute>} />
              <Route path="/account/downloads" element={<ProtectedRoute><AccountDownloadsPage /></ProtectedRoute>} />
              <Route path="/account/monitoring" element={<ProtectedRoute><AccountMonitoringPage /></ProtectedRoute>} />
              <Route path="/account/billing" element={<ProtectedRoute><AccountBillingPage /></ProtectedRoute>} />
              <Route path="/account/saved" element={<ProtectedRoute><AccountSavedPage /></ProtectedRoute>} />

              {/* ── Legacy dashboard redirects ── */}
              <Route path="/dashboard/profile" element={<Navigate to="/account/profile" replace />} />
              <Route path="/dashboard/reports" element={<Navigate to="/account/orders" replace />} />
              <Route path="/dashboard/invoices" element={<Navigate to="/account/invoices" replace />} />

              {/* ── Admin only ── */}
              <Route path="/admin" element={<AdminRoute section="dashboard"><AdminDashboard /></AdminRoute>} />
              <Route path="/admin/orders" element={<AdminRoute section="orders"><AdminOrdersPage /></AdminRoute>} />
              <Route path="/admin/order-status" element={<AdminRoute section="orders"><AdminOrderStatusPage /></AdminRoute>} />
              <Route path="/admin/orders/:id" element={<AdminRoute section="orders"><AdminOrderDetailPage /></AdminRoute>} />
              <Route path="/admin/fulfillment" element={<AdminRoute section="fulfillment"><AdminFulfillmentPage /></AdminRoute>} />
              <Route path="/admin/products" element={<AdminRoute section="products"><AdminProductsPage /></AdminRoute>} />
              <Route path="/admin/billing" element={<AdminRoute section="customers"><AdminBillingPage /></AdminRoute>} />
              <Route path="/admin/contact" element={<AdminRoute section="customers"><AdminContactPage /></AdminRoute>} />
              <Route path="/admin/customers" element={<AdminRoute section="customers"><AdminCustomersPage /></AdminRoute>} />
              <Route path="/admin/promo-codes" element={<AdminRoute section="promo_codes"><AdminPromoCodesPage /></AdminRoute>} />
              <Route path="/admin/source-health" element={<AdminRoute section="source_health"><AdminSourceHealthPage /></AdminRoute>} />
              <Route path="/admin/pricing-health" element={<AdminRoute section="pricing_health"><AdminPricingHealthPage /></AdminRoute>} />
              <Route path="/admin/certificates" element={<AdminRoute section="certificates"><AdminCertificatesPage /></AdminRoute>} />
              <Route path="/admin/audit-logs" element={<AdminRoute section="audit_logs"><AdminAuditLogsPage /></AdminRoute>} />
              <Route path="/admin/settings" element={<AdminRoute section="settings"><AdminSettingsPage /></AdminRoute>} />
              <Route path="/admin/tenants" element={<AdminRoute section="tenants"><AdminTenantsPage /></AdminRoute>} />
              <Route path="/admin/risk-review" element={<AdminRoute section="risk"><AdminRiskReviewPage /></AdminRoute>} />
              <Route path="/admin/roles" element={<AdminRoute section="roles"><AdminRolesPage /></AdminRoute>} />


              {/* ── Catch-all ── */}
              <Route path="*" element={<NotFound />} />
            </Routes>
</Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </CartProvider>
      </CurrencyProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
