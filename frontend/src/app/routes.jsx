import { Route, Routes } from "react-router-dom";

import Home from "../pages/Home";
import Login from "../pages/Login";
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

import AccountProfile from "../pages/AccountProfile";

// Owner – workers
import WorkersList from "../pages/owner/WorkersList";
import WorkerCreate from "../pages/owner/WorkerCreate";
import WorkerEdit from "../pages/owner/WorkerEdit";
import WorkerView from "../pages/owner/WorkerView";
import OwnerOrderDetail from "../pages/owner/OwnerOrderDetail";
import ConfirmOrders from "../pages/owner/ConfirmOrders";

// workers - tasks
import MyTasks from "../pages/worker/MyTasks";

// Owner – deliveries
import DeliveryOrders from "../pages/owner/DeliveryOrders";

// Inventory – suppliers & materials
import SuppliersList from "../pages/inventory/SuppliersList";
import SupplierCreate from "../pages/inventory/SupplierCreate";
import SupplierEdit from "../pages/inventory/SupplierEdit";
import ProductCreate from "../pages/inventory/ProductCreate";
import RawMaterialCreate from "../pages/inventory/RawMaterialCreate";
import RawMaterialsList from "../pages/inventory/RawMaterialsList";
import RawMaterialEdit from "../pages/inventory/RawMaterialEdit";

// Customer quotations
import QuotationList from "../pages/customer/quotations/QuotationList";
import QuotationDetail from "../pages/customer/quotations/QuotationDetail";
import QuotationCreate from "../pages/customer/quotations/QuotationCreate";
import QuotationEdit from "../pages/customer/quotations/QuotationEdit";

// Order Manager quotations
import OMQuotationList from "../pages/orderManager/quotations/OMQuotationList";
import OMQuotationDetail from "../pages/orderManager/quotations/OMQuotationDetail";

// Orders (Customer + Order Manager)
import OrderCreate from "../pages/customer/orders/OrderCreate";
import OrderList from "../pages/customer/orders/OrderList";
import OrderDetail from "../pages/customer/orders/OrderDetail";
import OMOrderList from "../pages/orderManager/orders/OMOrderList";
import OMOrderDetail from "../pages/orderManager/orders/OMOrderDetail";

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register/customer" element={<RegisterCustomer />} />

      {/* Generic protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/customer" element={<CustomerDashboard />} />
        <Route path="/account/profile" element={<AccountProfile />} />
      </Route>

      {/* Role-specific dashboards */}
      <Route element={<RoleRoute allow={["owner"]} />}>
        <Route path="/owner" element={<OwnerDashboard />} />
      </Route>

      <Route element={<RoleRoute allow={["order_manager"]} />}>
        <Route path="/order-manager" element={<OrderManagerDashboard />} />
      </Route>

      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory" element={<InventoryDashboard />} />
        <Route path="/inventory/products/new" element={<ProductCreate />} />
      </Route>

      <Route element={<RoleRoute allow={["supplier"]} />}>
        <Route path="/supplier" element={<SupplierDashboard />} />
      </Route>

      {/* Workers / Designers */}
      <Route element={<RoleRoute allow={["worker", "designer"]} />}>
        <Route path="/work" element={<WorkerDashboard />} />
        <Route path="/work/tasks" element={<MyTasks />} />
      </Route>

      {/* Delivery */}
      <Route element={<RoleRoute allow={["delivery"]} />}>
        <Route path="/delivery" element={<DeliveryDashboard />} />
      </Route>

      {/* Owner – workers management + Confirm Orders */}
      <Route element={<RoleRoute allow={["owner"]} />}>
        <Route path="/owner/workers" element={<WorkersList />} />
        <Route path="/owner/workers/new" element={<WorkerCreate />} />
        <Route path="/owner/workers/:id" element={<WorkerEdit />} />
        <Route path="/owner/workers/view/:id" element={<WorkerView />} />
        <Route path="/owner/confirm-orders" element={<ConfirmOrders />} />
        <Route path="/owner/orders/:id" element={<OwnerOrderDetail />} />
        <Route path="/owner/deliveries" element={<DeliveryOrders />} />
      </Route>

      {/* Inventory – suppliers & raw materials */}
      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory/suppliers" element={<SuppliersList />} />
        <Route path="/inventory/suppliers/new" element={<SupplierCreate />} />
        <Route path="/inventory/suppliers/:id" element={<SupplierEdit />} />
        <Route path="/inventory/raw-materials" element={<RawMaterialsList />} />
        <Route path="/inventory/raw-materials/new" element={<RawMaterialCreate />} />
        <Route path="/inventory/raw-materials/:id" element={<RawMaterialEdit />} />
      </Route>

      {/* Protected area for role-specific modules */}
      <Route element={<ProtectedRoute />}>
        {/* Customer: quotations + orders */}
        <Route element={<RoleRoute allow={["customer"]} />}>
          {/* Quotations */}
          <Route path="/customer/quotations" element={<QuotationList />} />
          <Route path="/customer/quotations/new" element={<QuotationCreate />} />
          <Route path="/customer/quotations/:id" element={<QuotationDetail />} />
          <Route path="/customer/quotations/edit/:id" element={<QuotationEdit />} />
          {/* Orders */}
          <Route path="/customer/orders" element={<OrderList />} />
          <Route path="/customer/orders/new" element={<OrderCreate />} />
          <Route path="/customer/orders/:id" element={<OrderDetail />} />
        </Route>

        {/* Order Manager: quotations + orders */}
        <Route element={<RoleRoute allow={["order_manager"]} />}>
          {/* Quotations */}
          <Route path="/order-manager/quotations" element={<OMQuotationList />} />
          <Route path="/order-manager/quotations/:id" element={<OMQuotationDetail />} />
          {/* Orders */}
          <Route path="/order-manager/orders" element={<OMOrderList />} />
          <Route path="/order-manager/orders/:id" element={<OMOrderDetail />} />
        </Route>
      </Route>
    </Routes>
  );
}
