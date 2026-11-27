import { WebSocket } from "ws";

export enum ConnectionStatusEnum {
  CONNECTED = "connected",
  AUTHENTICATING = "authenticating",
  AUTHENTICATED = "authenticated",
}

export interface InterfaceConnection {
  id: string;
  socket: WebSocket;

  status: ConnectionStatusEnum;

  publicKey?: Buffer;

  connectedAt: Date;
}
