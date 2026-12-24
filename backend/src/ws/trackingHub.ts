import type { IncomingMessage, Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";

export interface PublicBusPosition {
  bus_id: number;
  bus_number: string;
  route_code: string | null;
  direction: "AM" | "PM";
  lat: number;
  lng: number;
  speed_kph: number;
  heading: number;
  recorded_at: string;
  status: "live" | "stale" | "offline";
  is_demo: boolean;
}

interface ClientSubscription {
  ws: WebSocket;
  routeCode: string | null;
}

type SnapshotProvider = (routeCode?: string) => PublicBusPosition[];

class TrackingHub {
  private clients = new Set<ClientSubscription>();
  private wss: WebSocketServer | null = null;

  attach(server: Server, getSnapshot: SnapshotProvider): WebSocketServer {
    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    server.on("upgrade", (req: IncomingMessage, socket, head) => {
      const urlPath = (req.url || "").split("?")[0];
      const allMatch = /^\/ws\/tracking\/?$/.test(urlPath);
      const routeMatch = urlPath.match(/^\/ws\/tracking\/routes\/([A-Za-z0-9_-]+)\/?$/);

      if (!allMatch && !routeMatch) {
        socket.destroy();
        return;
      }

      const routeCode = routeMatch ? routeMatch[1].toUpperCase() : null;

      wss.handleUpgrade(req, socket, head, (ws) => {
        const sub: ClientSubscription = { ws, routeCode };
        this.clients.add(sub);

        const snapshot = getSnapshot(routeCode ?? undefined);
        ws.send(
          JSON.stringify({
            type: "tracking.snapshot",
            buses: snapshot,
          })
        );

        ws.on("message", () => {
          // Public tracking sockets are strictly read-only
        });

        ws.on("close", () => {
          this.clients.delete(sub);
        });
      });
    });

    return wss;
  }

  broadcastLocation(pos: PublicBusPosition): void {
    const message = JSON.stringify({
      type: "bus.location",
      ...pos,
    });

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (
        client.routeCode === null ||
        (pos.route_code && client.routeCode === pos.route_code.toUpperCase())
      ) {
        client.ws.send(message);
      }
    }
  }

  close(): void {
    for (const client of this.clients) {
      client.ws.close();
    }
    this.clients.clear();
    this.wss?.close();
    this.wss = null;
  }
}

export const trackingHub = new TrackingHub();
