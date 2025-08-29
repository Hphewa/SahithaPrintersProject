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

import AccountProfile from "../pages/AccountProfile";

// Owner – workers
import WorkersList from "../pages/owner/WorkersList";
import WorkerCreate from "../pages/owner/WorkerCreate";
import WorkerEdit from "../pages/owner/WorkerEdit";

// Inventory – suppliers
import SuppliersList from "../pages/inventory/SuppliersList";
import SupplierCreate from "../pages/inventory/SupplierCreate";
import SupplierEdit from "../pages/inventory/SupplierEdit";

// Customer quotations
import QuotationList from "../pages/customer/quotations/QuotationList";
import QuotationDetail from "../pages/customer/quotations/QuotationDetail";
import QuotationCreate from "../pages/customer/quotations/QuotationCreate";

// Order Manager quotations
import OMQuotationList from "../pages/orderManager/quotations/OMQuotationList";
import OMQuotationDetail from "../pages/orderManager/quotations/OMQuotationDetail";

import ProductCreate from "../pages/inventory/ProductCreate";

import RawMaterialCreate from "../pages/inventory/RawMaterialCreate";
import RawMaterialsList from "../pages/inventory/RawMaterialsList";
import RawMaterialEdit from "../pages/inventory/RawMaterialEdit";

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
        <Route
          path="/inventory/products/new"
          element={<ProductCreate />}
        />{" "}
      </Route>
      <Route element={<RoleRoute allow={["supplier"]} />}>
        <Route path="/supplier" element={<SupplierDashboard />} />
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
      </Route>
      {/* Customer quotations (nested under both guards) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allow={["customer"]} />}>
          <Route path="/customer/quotations" element={<QuotationList />} />
          <Route
            path="/customer/quotations/new"
            element={<QuotationCreate />}
          />
          <Route
            path="/customer/quotations/:id"
            element={<QuotationDetail />}
          />
        </Route>

        {/* Order manager: list & detail of customer quotations */}
        <Route element={<RoleRoute allow={["order_manager"]} />}>
          <Route
            path="/order-manager/quotations"
            element={<OMQuotationList />}
          />
          <Route
            path="/order-manager/quotations/:id"
            element={<OMQuotationDetail />}
          />
        </Route>
      </Route>
     
<Route element={<RoleRoute allow={["inventory_manager"]} />}>
  <Route path="/inventory" element={<InventoryDashboard />} />
  <Route path="/inventory/products/new" element={<ProductCreate />} />
  <Route path="/inventory/raw-materials" element={<RawMaterialsList />} />
  <Route path="/inventory/raw-materials/new" element={<RawMaterialCreate />} />
   <Route path="/inventory/raw-materials/:id" element={<RawMaterialEdit />} />
</Route>

    </Routes>
  );
}
