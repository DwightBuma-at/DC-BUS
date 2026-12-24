import type { BusLiveStatus, Direction, LiveBus } from "@/types/live";

export type WsConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

export interface TrackingSnapshotMessage {
  type: "tracking.snapshot";
  buses: LiveBus[];
}

export interface BusLocationMessage {
  type: "bus.location";
  bus_id: number;
  bus_number?: string;
  route_code: string | null;
  direction?: Direction;
  lat: number;
  lng: number;
  speed_kph: number;
  heading: number;
  recorded_at: string;
  status?: BusLiveStatus;
  is_demo?: boolean;
}

export type TrackingServerMessage = TrackingSnapshotMessage | BusLocationMessage;

export interface TrackingSocketCallbacks {
  onMessage: (message: TrackingServerMessage) => void;
  onStatusChange: (status: WsConnectionStatus) => void;
}

function buildWsUrl(routeCode?: string): string {
  const configured = import.meta.env.VITE_WS_BASE_URL as string | undefined;
  const path = routeCode ? `/ws/tracking/routes/${encodeURIComponent(routeCode)}/` : "/ws/tracking/";
  if (configured) {
    return `${configured.replace(/\/$/, "")}${path}`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}${path}`;
}

export class TrackingWebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private attempt = 0;
  private disposed = false;
  private readonly url: string;
  private readonly callbacks: TrackingSocketCallbacks;

  constructor(routeCode: string | undefined, callbacks: TrackingSocketCallbacks) {
    this.url = buildWsUrl(routeCode);
    this.callbacks = callbacks;
  }

  connect(): void {
    if (this.disposed) return;
    this.callbacks.onStatusChange(this.attempt === 0 ? "connecting" : "reconnecting");

    const socket = new WebSocket(this.url);
    this.ws = socket;

    socket.onopen = () => {
      if (this.disposed || this.ws !== socket) {
        socket.close();
        return;
      }
      this.attempt = 0;
      this.callbacks.onStatusChange("connected");
    };

    socket.onmessage = (event: MessageEvent<string>) => {
      if (this.disposed || this.ws !== socket) return;
      try {
        const parsed = JSON.parse(event.data) as TrackingServerMessage;
        if (parsed && (parsed.type === "tracking.snapshot" || parsed.type === "bus.location")) {
          this.callbacks.onMessage(parsed);
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    socket.onclose = () => {
      if (this.disposed || this.ws !== socket) return;
      this.ws = null;
      this.scheduleReconnect();
    };

    socket.onerror = () => {
      // onclose handles reconnect
    };
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;
    this.attempt += 1;
    const delayMs = Math.min(1000 * 2 ** (this.attempt - 1), 15000);
    this.callbacks.onStatusChange("reconnecting");
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    }
    this.callbacks.onStatusChange("disconnected");
  }
}
