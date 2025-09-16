// Backend/app.js
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

// Routes

const productRoutes   = require("./Routes/ProductRoutes");
const quotationRoutes = require("./Routes/QuotationRoutes");
const orderRoutes = require("./Routes/OrderRoutes");

const authRoutes      = require("./Routes/AuthRoutes");
const userRoutes      = require("./Routes/UserRoutes");
const rawMaterialRoutes = require("./Routes/RawMaterialRoutes");
const taskRoutes = require("./Routes/TaskRoutes"); // <-- ADD
const DeliveryRoutes = require("./Routes/DeliveryRoutes");
const supplyOrderRoutes  = require("./Routes/SupplyOrderRoutes");
const supplierMaterialRoutes = require("./Routes/SupplierMaterialRoutes");



const app = express();

/* ------------------------- MIDDLEWARE ------------------------- */
app.use(cors());
app.use(express.json());
// ✅ ADD THIS LINE HERE
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* --------------------------- ROUTES --------------------------- */
app.get("/", (_req, res) => res.send("API running (public test mode)"));
app.use("/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/rawmaterials", rawMaterialRoutes);

app.use("/api/tasks", taskRoutes); // <-- ADD

app.use("/api/deliveries", DeliveryRoutes);

app.use("/api/supply-orders", supplyOrderRoutes);
app.use("/api/supplier-materials", supplierMaterialRoutes);

app.use("/api/task-report", require("./Routes/TaskReportRoutes"));




/* ---------------------- DB CONNECTION ------------------------- */
const DB_USERNAME = "hphewa2";
const DB_PASSWORD = "UNsCECZPII5SQ4St";

const MONGO_URI =
  `mongodb+srv://${DB_USERNAME}:${DB_PASSWORD}` +
  "@cluster0.iafbgle.mongodb.net/SahithaPrintersDB?retryWrites=true&w=majority&appName=Cluster0";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
    app.listen(5000, () => {
      console.log("🚀 Server is running on http://localhost:5000");
    });
  })
  .catch((err) => console.error("❌ MongoDB connection error:", err));

/* ------------------------ ERROR HANDLER ------------------------ */
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});
