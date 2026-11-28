import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1").replace(
      /\/api\/v1\/?$/,
      ""
    );
    socket = io(apiBase, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });
  }
  return socket;
}
