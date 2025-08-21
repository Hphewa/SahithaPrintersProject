import { Route, Routes } from "react-router-dom";

import Home from "../pages/Home";
import Login from "../pages/Login";
import RegisterCustomer from "../pages/RegisterCustomer"; // add this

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
import WorkersList from "../pages/owner/WorkersList";
import WorkerCreate from "../pages/owner/WorkerCreate";
import WorkerEdit from "../pages/owner/WorkerEdit";
import SuppliersList from "../pages/inventory/SuppliersList";
import SupplierCreate from "../pages/inventory/SupplierCreate";
import SupplierEdit from "../pages/inventory/SupplierEdit";

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register/customer" element={<RegisterCustomer />} />

      {/* Protected generic wrapper */}
      <Route element={<ProtectedRoute />}>
        <Route path="/customer" element={<CustomerDashboard />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/account/profile" element={<AccountProfile />} />
      </Route>

      {/* Role specific routes */}
      <Route element={<RoleRoute allow={["owner"]} />}>
        <Route path="/owner" element={<OwnerDashboard />} />
      </Route>

      <Route element={<RoleRoute allow={["order_manager"]} />}>
        <Route path="/order-manager" element={<OrderManagerDashboard />} />
      </Route>

      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory" element={<InventoryDashboard />} />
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

      <Route element={<RoleRoute allow={["owner"]} />}>
        <Route path="/owner" element={<OwnerDashboard />} />

        {/* Workers management */}
        <Route path="/owner/workers" element={<WorkersList />} />
        <Route path="/owner/workers/new" element={<WorkerCreate />} />
        <Route path="/owner/workers/:id" element={<WorkerEdit />} />
      </Route>

      <Route element={<RoleRoute allow={["inventory_manager"]} />}>
        <Route path="/inventory" element={<InventoryDashboard />} />

        {/* Suppliers management */}
        <Route path="/inventory/suppliers" element={<SuppliersList />} />
        <Route path="/inventory/suppliers/new" element={<SupplierCreate />} />
        <Route path="/inventory/suppliers/:id" element={<SupplierEdit />} />
      </Route>
    </Routes>
  );
}
