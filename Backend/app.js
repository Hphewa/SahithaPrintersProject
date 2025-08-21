const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const authRoutes = require("./Routes/AuthRoutes");   // Auth (Register, Login, etc.)
const productRoutes = require("./Routes/ProductRoutes");
const userRoutes = require("./Routes/UserRoutes");

const app = express();

// ===== Auth config for JWT (no .env needed) =====
process.env.JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || "15m";

// ===== MongoDB Credentials =====
const DB_USERNAME = "hphewa2";
const DB_PASSWORD = "UNsCECZPII5SQ4St";

// ===== Middleware =====
app.use(cors());
app.use(express.json()); // Allows reading JSON in req.body

// ===== Routes =====
app.use("/users", userRoutes);  // e.g., /users/:id
app.use("/auth", authRoutes);   // e.g., /auth/register
app.use("/api/products", productRoutes);

app.get("/", (_req, res) => res.send("API running"));

// ===== MongoDB Connection =====
const MONGO_URI = `mongodb+srv://${DB_USERNAME}:${DB_PASSWORD}@cluster0.iafbgle.mongodb.net/SahithaPrintersDB?retryWrites=true&w=majority&appName=Cluster0`;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
    app.listen(5000, () => {
      console.log("🚀 Server is running on http://localhost:5000");
    });
  })
  .catch((err) => console.error("❌ MongoDB connection error:", err));
