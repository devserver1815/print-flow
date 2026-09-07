import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import DepartmentBoard from "@/pages/DepartmentBoard";
import NewOrder from "@/pages/NewOrder";
import OrderDetail from "@/pages/OrderDetail";
import EditOrder from "@/pages/EditOrder";
import PrintableJobOrder from "@/pages/PrintableJobOrder";
import PublicTracking from "@/pages/PublicTracking";
import Settings from "@/pages/Settings";
import OrderRegister from "@/pages/OrderRegister";
import Reports from "@/pages/Reports";
import DueOrders from "@/pages/DueOrders";
import ProductionMap from "@/pages/ProductionMap";
import { Customers, NewCustomer } from "@/pages/Customers";
import Team from "@/pages/Team";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/orders/new"} component={NewOrder} />
      <Route path={"/orders/:id/print"} component={PrintableJobOrder} />
      <Route path={"/orders/:id/edit"} component={EditOrder} />
      <Route path={"/orders/:id"} component={OrderDetail} />
      <Route path={"/track/:trackingCode"} component={PublicTracking} />
      <Route path={"/board/:department"} component={DepartmentBoard} />
      <Route path={"/team"} component={Team} />
      <Route path={"/settings"} component={Settings} />
      <Route path={"/all-orders"} component={OrderRegister} />
      <Route path={"/completed-orders"} component={OrderRegister} />
      <Route path={"/reports"} component={Reports} />
      <Route path={"/due"} component={DueOrders} />
      <Route path={"/production-map"} component={ProductionMap} />
      <Route path={"/customers"} component={Customers} />
      <Route path={"/customers/new"} component={NewCustomer} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
