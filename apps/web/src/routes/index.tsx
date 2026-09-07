import React from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { DashboardPage } from '../modules/dashboard/DashboardPage';
import { OrdersPage } from '../modules/print-ops/OrdersPage';
import { NewOrderPage } from '../modules/print-ops/NewOrderPage';
import { DueOrdersPage } from '../modules/print-ops/DueOrdersPage';
import { CompletedOrdersPage } from '../modules/print-ops/CompletedOrdersPage';
import { ProductionMapPage } from '../modules/production/ProductionMapPage';
import { InventoryPage } from '../modules/print-ops/InventoryPage';
import { AccountingPage } from '../modules/accounting/AccountingPage';
import { SetupPage } from '../modules/setup/SetupPage';
import { CustomersPage } from '../modules/customers/CustomersPage';
import { LoginPage } from '../modules/auth/LoginPage';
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
        element: (
          <ProtectedRoute permission="inventory.manage">
            <InventoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'accounting',
        element: (
          <ProtectedRoute permission="accounting.manage">
            <AccountingPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'setup',
        element: (
          <ProtectedRoute permission="setup.manage">
            <SetupPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'payroll',
        element: <Navigate to="/setup" replace />,
      },
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
