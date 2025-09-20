// Backend/app.js
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const cron = require("node-cron");

/* ---------------- CONFIG ---------------- */
const PORT = 5000;

// If you keep these hardcoded creds, leave as-is:
const DB_USERNAME = "hphewa2";
const DB_PASSWORD = "UNsCECZPII5SQ4St";
const MONGO_URI =
  `mongodb+srv://${DB_USERNAME}:${DB_PASSWORD}` +
  "@cluster0.iafbgle.mongodb.net/SahithaPrintersDB?retryWrites=true&w=majority&appName=Cluster0";

/* ---------------- ROUTES ---------------- */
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
const NotificationRoutes      = require("./Routes/NotificationRoutes");

const supplyReportRoutes = require("./Routes/SupplyReportRoutes"); 
const calendarRoutes = require("./Routes/CalendarRoutes");


// ⬇️ mount BOTH report routers
const orderReportRoutes       = require("./Routes/OReportRoutes");   // /api/reports/monthly (orders)
const inventoryReportRoutes   = require("./Routes/ReportRoutes");    // /api/reports/inventory-monthly

// Stock alerts
const stockAlertRoutes        = require("./Routes/StockAlertRoutes");
const { nightlyRecheck }      = require("./Controllers/stockMonitor");

/* ✅ Chat API (added) */
const chatRouter              = require("./Routes/chatRoutes"); // /api/chat

/* ---------------- APP & MIDDLEWARE ---------------- */
const app = express();

// CORS: allow CRA and Vite
const allowedOrigins = new Set(["http://localhost:3000", "http://localhost:5173"]);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);               // Postman, curl, etc.
      if (allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error("CORS: Origin not allowed"), false);
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ---------------- ROUTES ---------------- */
app.get("/", (_req, res) => res.send("API running (public test mode)"));

app.use("/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/calendar", calendarRoutes);

// ⬇️ register both
app.use("/api/reports", orderReportRoutes);
app.use("/api/reports", inventoryReportRoutes);

app.use("/api/rawmaterials", rawMaterialRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/deliveries", DeliveryRoutes);
app.use("/api/supply-orders", supplyOrderRoutes);
app.use("/api/supplier-materials", supplierMaterialRoutes);
app.use("/api/task-report", taskReportRoutes);
app.use("/api/notifications", NotificationRoutes);
app.use("/api/stock-alerts", stockAlertRoutes);
app.use("/api/supply-reports", supplyReportRoutes);

/* ✅ mount chat routes (added) */
app.use("/api/chat", chatRouter);

/* ---------------- SOCKET.IO ---------------- */
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: Array.from(allowedOrigins), credentials: true },
});
app.set("io", io);
io.on("connection", () => { /* noop */ });

/* ---------------- DB + START ---------------- */
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");

    // Nightly 06:15 recheck
    cron.schedule("15 6 * * *", () => nightlyRecheck(io));

    server.listen(PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });

/* -------------- ERROR HANDLER -------------- */
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

module.exports = app;
