import { WsException } from "@nestjs/websockets";

export class InvalidPeerException extends WsException {
  public static readonly message: string = "Invalid peer";
  public static readonly type: string = "INVALID_PEER";

  constructor() {
    super({
      message: InvalidPeerException.message,
      type: InvalidPeerException.type,
    });
  }
}
