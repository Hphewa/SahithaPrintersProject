// src/app/routes.jsx
import { Route, Routes } from "react-router-dom";

import Home from "../pages/Home";
import Login from "../pages/Login";
import ProductsBrowse from "../pages/ProductsBrowse";
import RegisterCustomer from "../pages/RegisterCustomer";

import ProtectedRoute from "../components/ProtectedRoute";
import RoleRoute from "../components/RoleRoute";

import CustomerDashboard from "../pages/dashboards/CustomerDashboard";
import OwnerDashboard from "../pages/dashboards/OwnerDashboard";
import OrderManagerDashboard from "../pages/dashboards/OrderManagerDashboard";
import InventoryDashboard from "../pages/dashboards/InventoryDashboard";
import SupplierDashboard from "../pages/dashboards/SupplierDashboard";
import WorkerDashboard from "../pages/dashboards/WorkerDashboard";
import DeliveryDashboard from "../pages/dashboards/DeliveryDashboard";
import SupplierSupplyOrdersList from "../pages/supplier/SupplierSupplyOrdersList";
import SupplierSupplyOrderDetail from "../pages/supplier/SupplierSupplyOrderDetail";

// single profile component for all roles
import AccountProfile from "../pages/AccountProfile";

/** Owner – workers & orders */
import WorkersList from "../pages/owner/WorkersList";
import WorkerCreate from "../pages/owner/WorkerCreate";
import WorkerEdit from "../pages/owner/WorkerEdit";
import WorkerView from "../pages/owner/WorkerView";
import OwnerOrderDetail from "../pages/owner/OwnerOrderDetail";
import ConfirmOrders from "../pages/owner/ConfirmOrders";
import DeliveryOrders from "../pages/owner/DeliveryOrders";
import TaskReportPage from "../pages/owner/TaskReportPage";
import AllTasks from "../pages/owner/AllTasks";

/** Workers */
import MyTasks from "../pages/worker/MyTasks";
import MyDeliveries from "../pages/worker/MyDeliveries";

/** Inventory – suppliers & materials & products */
import SuppliersList from "../pages/inventory/SuppliersList";
import SupplierCreate from "../pages/inventory/SupplierCreate";
import SupplierEdit from "../pages/inventory/SupplierEdit";
import SupplierView from "../pages/inventory/SupplierView";

import RawMaterialCreate from "../pages/inventory/RawMaterialCreate";
import RawMaterialsList from "../pages/inventory/RawMaterialsList";
import RawMaterialEdit from "../pages/inventory/RawMaterialEdit";

import ProductCreate from "../pages/inventory/ProductCreate";
import ProductsList from "../pages/inventory/ProductsList";
import ProductEdit from "../pages/inventory/ProductEdit";
import ProductView    from "../pages/inventory/ProductView"; 

/** Inventory – supply orders */
import SupplyOrderCreate from "../pages/inventory/SupplyOrderCreate";
import SupplyOrdersList from "../pages/inventory/SupplyOrdersList";
import SupplyOrderDetail from "../pages/inventory/SupplyOrderDetail";

/** Customer quotations */
import QuotationList from "../pages/customer/quotations/QuotationList";
import QuotationDetail from "../pages/customer/quotations/QuotationDetail";
import QuotationCreate from "../pages/customer/quotations/QuotationCreate";
import QuotationEdit from "../pages/customer/quotations/QuotationEdit";

/** Order Manager quotations */
import OMQuotationList from "../pages/orderManager/quotations/OMQuotationList";
import OMQuotationDetail from "../pages/orderManager/quotations/OMQuotationDetail";
import OMMonthlyReport from "../pages/orderManager/dashboards/OMMonthlyReport";

/** Orders (Customer + Order Manager) */
import OrderCreate from "../pages/customer/orders/OrderCreate";
import OrderList from "../pages/customer/orders/OrderList";
import OrderDetail from "../pages/customer/orders/OrderDetail";
import OMOrderList from "../pages/orderManager/orders/OMOrderList";
import OMOrderDetail from "../pages/orderManager/orders/OMOrderDetail";
import OrderEdit from "../pages/customer/orders/OrderEdit";

/** Public product page */
import ProductPublic from "../pages/ProductPublic";

import MaterialUsageInbox from "../pages/inventory/MaterialUsageInbox";
import SupplyMonthly from "../pages/inventory/reports/SupplyMonthly";


/** NEW: About page (public) */
import About from "../pages/About";
import HelpCenter from "../pages/support/HelpCenter";
import OwnerDeliveryCalendar from "../pages/owner/OwnerDeliveryCalendar";
import MyDeliveryCalendar from "../pages/worker/MyDeliveryCalendar";


import StockCharts from "../pages/inventory/StockCharts";
import MonthlyInventoryReport from "../pages/inventory/MonthlyInventoryReport";


export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />

      <Route path="/products" element={<ProductsBrowse />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register/customer" element={<RegisterCustomer />} />
      <Route path="/products/:id" element={<ProductPublic />} />
      {/* NEW: public About route */}
      <Route path="/about" element={<About />} />

      {/* Make Help Center PUBLIC so anyone can open it */}
      <Route path="/support" element={<HelpCenter />} />

      {/* Generic protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/customer" element={<CustomerDashboard />} />
        {/* Directly use the single profile page */}
        <Route path="/account/profile" element={<AccountProfile />} />
      </Route>

      {/* Dashboards by role */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["owner"]} />}>
          <Route path="/owner" element={<OwnerDashboard />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["order_manager"]} />}>
          <Route path="/order-manager" element={<OrderManagerDashboard />} />
        </Route>
      </Route>

      {/* <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["inventory_manager"]} />}>
          <Route path="/inventory" element={<InventoryDashboard />} />
        </Route>
      </Route> */}

      <Route element={<ProtectedRoute />}>
  <Route element={<RoleRoute allow={["supplier"]} />}>
    <Route path="/supplier" element={<SupplierDashboard />} />
    <Route path="/supplier/supply-orders" element={<SupplierSupplyOrdersList />} />
    <Route path="/supplier/supply-orders/:id" element={<SupplierSupplyOrderDetail />} /> {/* NEW */}
  </Route>
</Route>

      {/* Workers & Designers */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["worker", "designer"]} />}>
          <Route path="/work" element={<WorkerDashboard />} />
          <Route path="/work/tasks" element={<MyTasks />} />
          <Route path="/worker/my-deliveries" element={<MyDeliveries />} />
        </Route>
      </Route>

      {/* Delivery (riders) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["delivery"]} />}>
          <Route path="/delivery" element={<DeliveryDashboard />} />
          <Route path="/delivery/my-deliveries" element={<MyDeliveries />} />
          <Route path="/delivery/calendar" element={<MyDeliveryCalendar />} />
        </Route>
      </Route>

      {/* Owner – workers & deliveries */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["owner"]} />}>
          {/* 👇 owner calendar belongs here */}
          <Route path="/owner/delivery-calendar" element={<OwnerDeliveryCalendar />} />

          <Route path="/owner/workers" element={<WorkersList />} />
          <Route path="/owner/workers/new" element={<WorkerCreate />} />
          <Route path="/owner/workers/:id" element={<WorkerEdit />} />
          <Route path="/owner/workers/view/:id" element={<WorkerView />} />
          <Route path="/owner/confirm-orders" element={<ConfirmOrders />} />
          <Route path="/owner/orders/:id" element={<OwnerOrderDetail />} />
          <Route path="/owner/deliveries" element={<DeliveryOrders />} />
          <Route path="/owner/task-report" element={<TaskReportPage />} />
          <Route path="/owner/tasks/all" element={<AllTasks/>} />
        </Route>
      </Route>

      {/* Inventory */}
   {/* Inventory (no sidebar layout, just direct routes) */}
<Route element={<ProtectedRoute />}>
  <Route element={<RoleRoute allow={["inventory_manager"]} />}>
    <Route path="/inventory" element={<InventoryDashboard />} />

    {/* Suppliers */}
    <Route path="/inventory/suppliers" element={<SuppliersList />} />
    <Route path="/inventory/suppliers/new" element={<SupplierCreate />} />
    <Route path="/inventory/suppliers/:id" element={<SupplierEdit />} />
    <Route path="/inventory/suppliers/:id/view" element={<SupplierView />} />

    {/* Raw materials */}
    <Route path="/inventory/raw-materials" element={<RawMaterialsList />} />
    <Route path="/inventory/raw-materials/new" element={<RawMaterialCreate />} />
    <Route path="/inventory/raw-materials/:id" element={<RawMaterialEdit />} />

    {/* Products */}
    <Route path="/inventory/products" element={<ProductsList />} />
    <Route path="/inventory/products/new" element={<ProductCreate />} />
    <Route path="/inventory/products/:id" element={<ProductEdit />} />
    <Route path="/inventory/products/:id/view" element={<ProductView />} />  

    {/* Purchase (Supply) Orders */}
    <Route path="/inventory/supply-orders" element={<SupplyOrdersList />} />
    <Route path="/inventory/supply-orders/new" element={<SupplyOrderCreate />} />
    <Route path="/inventory/supply-orders/:id" element={<SupplyOrderDetail />} />

    {/* Usage inbox */}
    <Route path="/inventory/usages" element={<MaterialUsageInbox />} />

    {/* Reports */}
    <Route path="/inventory/reports/supply-monthly" element={<SupplyMonthly />} />
    <Route path="/inventory/charts" element={<StockCharts />} />
    <Route path="/inventory/reports/monthly" element={<MonthlyInventoryReport />} />
  </Route>
</Route>


      {/* Customer & Order Manager areas */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["customer"]} />}>
          <Route path="/customer/quotations" element={<QuotationList />} />
          <Route path="/customer/quotations/new" element={<QuotationCreate />} />
          <Route path="/customer/quotations/:id" element={<QuotationDetail />} />
          <Route path="/customer/quotations/edit/:id" element={<QuotationEdit />} />

          <Route path="/customer/orders" element={<OrderList />} />
          <Route path="/customer/orders/new" element={<OrderCreate />} />
          <Route path="/customer/orders/:id" element={<OrderDetail />} />
          <Route path="/customer/orders/:id/edit" element={<OrderEdit />} />

        </Route>

        <Route element={<RoleRoute allow={["order_manager"]} />}>
          <Route path="/order-manager/quotations" element={<OMQuotationList />} />
          <Route path="/order-manager/quotations/:id" element={<OMQuotationDetail />} />
          <Route path="/order-manager/orders" element={<OMOrderList />} />
          <Route path="/order-manager/orders/:id" element={<OMOrderDetail />} />
          <Route path="/order-manager/reports/monthly" element={<OMMonthlyReport />} />
        </Route>
      </Route>
    </Routes>
  );
}
