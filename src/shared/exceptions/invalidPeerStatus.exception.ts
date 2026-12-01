import { WsException } from "@nestjs/websockets";

export class InvalidPeerStatusException extends WsException {
  public static readonly message: string = "Peer is not authenticating";
  public static readonly type: string = "INVALID_PEER_STATUS";

  constructor() {
    super({
      message: InvalidPeerStatusException.message,
      type: InvalidPeerStatusException.type,
    });
  }
}
