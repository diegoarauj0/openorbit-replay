import { WebSocket } from "ws";

export enum PeerStatusEnum {
  AUTHENTICATING = "authenticating",
  AUTHENTICATED = "authenticated",
  CONNECTED = "connected",
}

export interface InterfacePeer {
  status: PeerStatusEnum;
  publicKey?: Uint8Array;
  connectedAt: Date;
  socket: WebSocket;
  id: string;
}
