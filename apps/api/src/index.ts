import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { prisma } from "@nexlivo/db";
import authRoutes from "./routes/auth.routes";
import storeRoutes from "./routes/store.routes";
import sellerRoutes from "./routes/seller.routes";
import orderRoutes from "./routes/order.routes";
import riderRoutes from "./routes/rider.routes";
import adminRoutes from "./routes/admin.routes";
import paymentRoutes from "./routes/payment.routes";
import { errorHandler } from "./middleware/errorHandler";
import { initSocket } from "./socket";

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 4000;

initSocket(server);

app.use(helmet());
app.use(
  cors({
    origin: ["http://localhost:3000"],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get("/api/v1/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      service: "nexlivo-api",
      db: "connected",
      realtime: "socket.io",
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({ status: "error", db: "disconnected" });
  }
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/stores", storeRoutes);
app.use("/api/v1/seller", sellerRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/rider", riderRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/payments", paymentRoutes);

app.use(errorHandler);

server.listen(PORT, () => {
  console.log(`NEXLIVO API + Socket.IO running on http://localhost:${PORT}/api/v1`);
});
