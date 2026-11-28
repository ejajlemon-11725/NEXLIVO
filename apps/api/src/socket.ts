import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";

let io: Server | null = null;

interface JwtPayload {
  userId: string;
  role: string;
}

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: ["http://localhost:3000"],
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next();
    try {
      const secret =
        process.env.JWT_ACCESS_SECRET ||
        "nexlivo_dev_access_secret_key_change_in_prod_32chars";
      const decoded = jwt.verify(token, secret) as JwtPayload;
      socket.data.user = decoded;
    } catch {
      // Allow connection for public order room tracking if needed
    }
    next();
  });

  io.on("connection", (socket: Socket) => {
    const user = socket.data.user as JwtPayload | undefined;
    if (user) {
      socket.join(`user:${user.userId}`);
      socket.join(`role:${user.role}`);
    }

    socket.on("join:store", (storeId: string) => {
      if (storeId) socket.join(`store:${storeId}`);
    });

    socket.on("join:order", (orderId: string) => {
      if (orderId) socket.join(`order:${orderId}`);
    });
  });

  return io;
}

export function emitOrderEvent(
  event: "order:new" | "order:updated",
  payload: {
    id: string;
    orderNumber: string;
    status: string;
    customerId?: string;
    storeId?: string | null;
    riderId?: string | null;
  }
) {
  if (!io) return;

  io.to(`order:${payload.id}`).emit(event, payload);
  io.to("role:ADMIN").emit(event, payload);

  if (payload.customerId) {
    io.to(`user:${payload.customerId}`).emit(event, payload);
  }
  if (payload.storeId) {
    io.to(`store:${payload.storeId}`).emit(event, payload);
  }
  if (payload.riderId) {
    io.to(`user:${payload.riderId}`).emit(event, payload);
  }
}
