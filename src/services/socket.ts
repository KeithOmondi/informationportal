import { io, Socket } from "socket.io-client";
import { store } from "../store/store";
import { incrementUnread } from "../store/slices/notificationSlice";

/* ===================================================
    Types
=================================================== */
interface SocketMessage {
  _id: string;
  content?: string;
  senderName?: string;
  // Add other relevant message fields here
}

let socket: Socket | null = null;

/* ===================================================
    INITIALIZE SOCKET
=================================================== */

export const initSocket = (userId: string): Socket => {
  if (!socket) {

    const rawUrl = (import.meta.env.VITE_API_URL as string) || "";

    // Clean up the URL to get the base domain for the socket connection
    const SOCKET_URL = rawUrl
      ? rawUrl.replace(/\/api\/v1\/?$/, "").replace(/\/api\/?$/, "")
      : "http://localhost:8000";


    // SOCKET_URL ends in /api/v1/jconference, which the server reads as the conference channel.
    // The socket proves who it is with the same access token as the API calls.
    socket = io(SOCKET_URL, {
      withCredentials: true,
      auth: (cb) => cb({ token: store.getState().auth.accessToken }),
      transports: ["websocket"],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    /* ================= CONNECT ================= */

    socket.on("connect", () => {
      socket?.emit("setup", { _id: userId });
    });

    /* ================= NEW MESSAGE ================= */

    socket.on("message received", (message: SocketMessage) => {

      // Increment unread count in Redux
      store.dispatch(incrementUnread());

      // Trigger push notification if app is in background
      if (document.visibilityState === 'hidden' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification('New Message', {
            body: message?.content || 'You have a new message',
            icon: '/icon/pwa-192.png',
            badge: '/icon/pwa-192.png',
            tag: 'new-message', // Prevents duplicate notifications
          });
        });
      }
    });

    /* ================= ERROR ================= */

    socket.on("connect_error", (err: Error) => {
      console.error("❌ Socket Connection Error:", err.message);
    });
  }

  return socket;
};

/* ===================================================
    GET EXISTING SOCKET
=================================================== */

export const getSocket = (): Socket | null => {
  return socket;
};

/* ===================================================
    DISCONNECT SOCKET
=================================================== */

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};