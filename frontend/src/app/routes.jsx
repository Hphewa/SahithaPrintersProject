// src/app/routes.jsx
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
import SupplierSupplyOrdersList from "../pages/supplier/SupplierSupplyOrdersList";

import AccountProfile from "../pages/AccountProfile";

// Owner – workers
import WorkersList from "../pages/owner/WorkersList";
import WorkerCreate from "../pages/owner/WorkerCreate";
import WorkerEdit from "../pages/owner/WorkerEdit";

// Inventory – suppliers
import SuppliersList from "../pages/inventory/SuppliersList";
import SupplierCreate from "../pages/inventory/SupplierCreate";
import SupplierEdit from "../pages/inventory/SupplierEdit";
import SupplierView from "../pages/inventory/SupplierView"; 

// Customer quotations
import QuotationList from "../pages/customer/quotations/QuotationList";
import QuotationDetail from "../pages/customer/quotations/QuotationDetail";
import QuotationCreate from "../pages/customer/quotations/QuotationCreate";
import QuotationEdit from "../pages/customer/quotations/QuotationEdit";

// Order Manager quotations
import OMQuotationList from "../pages/orderManager/quotations/OMQuotationList";
import OMQuotationDetail from "../pages/orderManager/quotations/OMQuotationDetail";

/* ===== NEW: Orders (Customer + Order Manager) ===== */
// Customer orders
import OrderCreate from "../pages/customer/orders/OrderCreate";
import OrderList from "../pages/customer/orders/OrderList";
import OrderDetail from "../pages/customer/orders/OrderDetail";

// Order Manager orders
import OMOrderList from "../pages/orderManager/orders/OMOrderList";
import OMOrderDetail from "../pages/orderManager/orders/OMOrderDetail";

/** Raw Materials */
import ProductCreate from "../pages/inventory/ProductCreate";
// FIX: correct relative path from src/app → src/pages
import ProductsList from "../pages/inventory/ProductsList"; // ← changed
import ProductEdit from "../pages/inventory/ProductEdit";   // ← changed

import RawMaterialCreate from "../pages/inventory/RawMaterialCreate";
import RawMaterialsList from "../pages/inventory/RawMaterialsList";
import RawMaterialEdit from "../pages/inventory/RawMaterialEdit";
import ProductPublic from "../pages/ProductPublic";


import SupplyOrderCreate from "../pages/inventory/SupplyOrderCreate";
import SupplyOrdersList from "../pages/inventory/SupplyOrdersList";
import SupplyOrderDetail from "../pages/inventory/SupplyOrderDetail";




export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register/customer" element={<RegisterCustomer />} />
      <Route path="/products/:id" element={<ProductPublic />} />
      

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
  <Route
    path="/supplier/supply-orders"
    element={<SupplierSupplyOrdersList />}   // Uppercase component
  />
</Route>
      <Route element={<RoleRoute allow={["worker", "designer"]} />}>
        <Route path="/work" element={<WorkerDashboard />} />
      </Route>
      <Route element={<RoleRoute allow={["delivery"]} />}>
        <Route path="/delivery" element={<DeliveryDashboard />} />
      </Route>

      {/* Owner – workers management */}
      <Route element={<RoleRoute allow={["owner"]} />}>
        <Route path="/owner/workers" element={<WorkersList />} />
        <Route path="/owner/workers/new" element={<WorkerCreate />} />
        <Route path="/owner/workers/:id" element={<WorkerEdit />} />
      </Route>

      {/* Inventory – suppliers management */}
      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory/suppliers" element={<SuppliersList />} />
        <Route path="/inventory/suppliers/new" element={<SupplierCreate />} />
     <Route path="/inventory/suppliers/:id" element={<SupplierEdit />} />
+    <Route path="/inventory/suppliers/:id/view" element={<SupplierView />} />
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
          <Route path="/order-manager/quotations" element={<OMQuotationList />} />
          <Route path="/order-manager/quotations/:id" element={<OMQuotationDetail />} />
          <Route path="/order-manager/orders" element={<OMOrderList />} />
          <Route path="/order-manager/orders/:id" element={<OMOrderDetail />} />
        </Route>
      </Route>


     
<Route element={<RoleRoute allow={["inventory_manager"]} />}>
  <Route path="/inventory" element={<InventoryDashboard />} />
  <Route path="/inventory/products/new" element={<ProductCreate />} />
  <Route path="/inventory/raw-materials" element={<RawMaterialsList />} />
  <Route path="/inventory/raw-materials/new" element={<RawMaterialCreate />} />
   <Route path="/inventory/raw-materials/:id" element={<RawMaterialEdit />} />
    <Route path="/inventory/supply-orders" element={<SupplyOrdersList />} />
   <Route path="/inventory/supply-orders/new" element={<SupplyOrderCreate />} />
   <Route path="/inventory/supply-orders/:id" element={<SupplyOrderDetail />} />
</Route>


      {/* Inventory manager — full inventory module */}
      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory" element={<InventoryDashboard />} />
        <Route path="/inventory/products/new" element={<ProductCreate />} />
        <Route path="/inventory/products" element={<ProductsList />} />
        <Route path="/inventory/products/:id" element={<ProductEdit />} />
        <Route path="/inventory/raw-materials" element={<RawMaterialsList />} />
        <Route path="/inventory/raw-materials/new" element={<RawMaterialCreate />} />
        <Route path="/inventory/raw-materials/:id" element={<RawMaterialEdit />} />
      </Route>
    </Routes>
  );
}
