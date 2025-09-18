// Backend/app.js
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

// ------------------- 1) Create app FIRST -------------------
const app = express();

// ------------------- 2) Middlewares ------------------------
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ------------------- 3) Routes (imports) -------------------
const productRoutes           = require("./Routes/ProductRoutes");
const quotationRoutes         = require("./Routes/QuotationRoutes");
const orderRoutes             = require("./Routes/OrderRoutes");
const authRoutes              = require("./Routes/AuthRoutes");
const userRoutes              = require("./Routes/UserRoutes");
const rawMaterialRoutes       = require("./Routes/RawMaterialRoutes");
const taskRoutes              = require("./Routes/TaskRoutes");
const DeliveryRoutes          = require("./Routes/DeliveryRoutes");
const supplyOrderRoutes       = require("./Routes/SupplyOrderRoutes");
const supplierMaterialRoutes  = require("./Routes/SupplierMaterialRoutes");
const taskReportRoutes        = require("./Routes/TaskReportRoutes");
const NotificationRoutes      = require("./Routes/NotificationRoutes"); // NEW

// ------------------- 4) Routes (registration) --------------
app.get("/", (_req, res) => res.send("API running (public test mode)"));

app.use("/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/rawmaterials", rawMaterialRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/deliveries", DeliveryRoutes);
app.use("/api/supply-orders", supplyOrderRoutes);
app.use("/api/supplier-materials", supplierMaterialRoutes);
app.use("/api/task-report", taskReportRoutes);
app.use("/api/notifications", NotificationRoutes);           // NEW (after app is created)

// ------------------- 5) DB connect & start server ----------
const DB_USERNAME = "hphewa2";
const DB_PASSWORD = "UNsCECZPII5SQ4St";
const MONGO_URI =
  `mongodb+srv://${DB_USERNAME}:${DB_PASSWORD}` +
  "@cluster0.iafbgle.mongodb.net/SahithaPrintersDB?retryWrites=true&w=majority&appName=Cluster0";

const PORT = process.env.PORT || 5000;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");

    // Start HTTP server ONCE
    const server = app.listen(PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${PORT}`);
    });

    // Init Socket.IO & cron AFTER server is up
    const { initIO } = require("./realtime/socket");
    const { startDueJobs } = require("./jobs/dueJobs");
    initIO(server);
    startDueJobs();
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });

// ------------------- 6) Error handler ----------------------
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

module.exports = app;
