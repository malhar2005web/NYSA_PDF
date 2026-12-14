import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import fs from "fs";
import os from "os";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

import { initDB } from "./db/index.js";
import { startCloudflareTunnel, getTunnelInfo } from "./services/tunnelService.js";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import printRoutes from "./routes/printRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import requisitionRoutes from "./routes/requisitionRoutes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Ensure upload folders exist
const bmrDir = path.join(__dirname, "uploads/bmr");
const bprDir = path.join(__dirname, "uploads/bpr");
if (!fs.existsSync(bmrDir)) fs.mkdirSync(bmrDir, { recursive: true });
if (!fs.existsSync(bprDir)) fs.mkdirSync(bprDir, { recursive: true });

// Global Middlewares
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// Serve static PDF uploads folder
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Endpoints
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/documents", documentRoutes);
app.use("/api/v1/prints", printRoutes);
app.use("/api/v1/audit", auditRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/requisitions", requisitionRoutes);

// Health Check Endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
});

// Cloudflare Public Tunnel Info Endpoint (Works across any Wi-Fi / Internet)
app.get("/api/v1/system/network-info", (req, res) => {
  const info = getTunnelInfo();
  if (!info.publicUrl && info.status !== "starting") {
    startCloudflareTunnel(PORT);
  }
  res.status(200).json({
    publicUrl: info.publicUrl,
    tunnelStatus: info.status,
    error: info.error,
    port: PORT,
  });
});

// Serve Frontend Production Build if present
const frontendDist = process.env.FRONTEND_DIST || path.join(__dirname, "../frontend/dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      return next();
    }
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Unhandled API Error:", err);
  res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
});

// Start Server after Database Initialization
initDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Pharma BMR/BPR Backend Server running on http://localhost:${PORT}`);
      startCloudflareTunnel(PORT);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize system backend:", err);
  });
