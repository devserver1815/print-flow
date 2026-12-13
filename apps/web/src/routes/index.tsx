import React from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { DashboardPage } from '../modules/dashboard/DashboardPage';
import { OrdersPage } from '../modules/print-ops/OrdersPage';
import { NewOrderPage } from '../modules/print-ops/NewOrderPage';
import { DueOrdersPage } from '../modules/print-ops/DueOrdersPage';
import { CompletedOrdersPage } from '../modules/print-ops/CompletedOrdersPage';
import { ProductionMapPage } from '../modules/production/ProductionMapPage';
import { SetupPage } from '../modules/setup/SetupPage';
import { OrganizationPage } from '../modules/setup/OrganizationPage';
import { CustomersPage } from '../modules/customers/CustomersPage';
import { LoginPage } from '../modules/auth/LoginPage';
import { OrderStatusPage } from '../modules/print-ops/OrderStatusPage';
import { PublicOrderStatusPage } from '../modules/print-ops/PublicOrderStatusPage';
import { JobOrderDetailPage } from '../modules/print-ops/JobOrderDetailPage';
import { StageTemplatesPage } from '../modules/setup/StageTemplatesPage';
import { DepartmentBoardPage } from '../modules/production/DepartmentBoardPage';
import { AccountingPage } from '../modules/accounting/AccountingPage';
import { useAuth } from '../context/AuthContext';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

// Route guard checking authentication and optional permission
const ProtectedRoute: React.FC<{ children: React.ReactNode; permission?: string }> = ({
  children,
  permission,
}) => {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div className="p-8 max-w-lg mx-auto">
        <Card className="p-6 text-center border-amber-200 bg-amber-50/50 space-y-4">
          <ShieldAlert className="w-12 h-12 mx-auto text-amber-500" />
          <h3 className="text-base font-bold text-slate-900">
            पहुँच अनुमति छैन (Access Denied)
          </h3>
          <p className="text-xs text-slate-600">
            तपाईंको वर्तमान भूमिकालाई यो पृष्ठ हेर्ने अनुमति प्रदान गरिएको छैन। थप अनुमतिका लागि कृपया प्रशासकसँग सम्पर्क गर्नुहोस्।
          </p>
          <Button variant="primary" onClick={() => window.history.back()} className="mt-2">
            अघिल्लो पृष्ठमा फर्कनुहोस्
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/public/order-status/:orderNumber',
    element: <PublicOrderStatusPage />,
  },
  {
    path: '/order-status/:orderNumber',
    element: <ProtectedRoute permission="orders.view"><OrderStatusPage /></ProtectedRoute>,
  },
  {
    path: '/order-status',
    element: <ProtectedRoute permission="orders.view"><OrderStatusPage /></ProtectedRoute>,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute permission="dashboard.view">
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'board',
        element: (
          <ProtectedRoute permission="dashboard.view">
            <DepartmentBoardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'board/:departmentCode',
        element: (
          <ProtectedRoute permission="dashboard.view">
            <DepartmentBoardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'production-map',
        element: (
          <ProtectedRoute permission="production.map">
            <ProductionMapPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/new',
        element: (
          <ProtectedRoute permission="orders.create">
            <NewOrderPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders',
        element: (
          <ProtectedRoute permission="orders.view">
            <OrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/:id',
        element: (
          <ProtectedRoute permission="orders.view">
            <JobOrderDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/:id/edit',
        element: (
          <ProtectedRoute permission="orders.create">
            <NewOrderPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'all-orders',
        element: <Navigate to="/orders" replace />,
      },
      {
        path: 'due',
        element: (
          <ProtectedRoute permission="orders.due">
            <DueOrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'completed-orders',
        element: (
          <ProtectedRoute permission="orders.completed">
            <CompletedOrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'clients',
        element: (
          <ProtectedRoute permission="customers.manage">
            <CustomersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory',
        element: <Navigate to="/items" replace />,
      },
      {
        path: 'accounting',
        element: <ProtectedRoute permission="accounting.invoice.create"><AccountingPage /></ProtectedRoute>,
      },
      { path: 'employees', element: <ProtectedRoute permission="setup.manage"><SetupPage section="staff" /></ProtectedRoute> },
      { path: 'organization', element: <ProtectedRoute permission="setup.manage"><OrganizationPage /></ProtectedRoute> },
      { path: 'permissions', element: <ProtectedRoute permission="setup.manage"><SetupPage section="permissions" /></ProtectedRoute> },
      { path: 'items', element: <ProtectedRoute permission="inventory.manage"><SetupPage section="items" /></ProtectedRoute> },
      { path: 'setup/finishing', element: <ProtectedRoute permission="setup.manage"><SetupPage section="finishing" /></ProtectedRoute> },
      { path: 'setup/machines', element: <ProtectedRoute permission="setup.manage"><SetupPage section="machines" /></ProtectedRoute> },
      { path: 'setup/units', element: <ProtectedRoute permission="setup.manage"><SetupPage section="units" /></ProtectedRoute> },
      { path: 'setup/page-sizes', element: <ProtectedRoute permission="setup.manage"><SetupPage section="page-sizes" /></ProtectedRoute> },
      { path: 'setup/stages', element: <ProtectedRoute permission="setup.manage"><StageTemplatesPage /></ProtectedRoute> },
      { path: 'setup/workflow-stages', element: <Navigate to="/setup/stages" replace /> },
      { path: 'setup/company-info', element: <ProtectedRoute permission="setup.manage"><SetupPage section="company-info" /></ProtectedRoute> },
      { path: 'metadata', element: <Navigate to="/setup/company-info" replace /> },
      {
        path: 'setup',
        element: <Navigate to="/setup/finishing" replace />,
      },
      {
        path: 'payroll',
        element: <Navigate to="/employees" replace />,
      },
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
