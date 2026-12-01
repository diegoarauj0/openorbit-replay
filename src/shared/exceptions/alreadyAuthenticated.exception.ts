import { WsException } from "@nestjs/websockets";

export class AlreadyAuthenticatedException extends WsException {
  public static readonly message: string = "Peer is already authenticated";
  public static readonly type: string = "ALREADY_AUTHENTICATED";

  constructor() {
    super({
      message: AlreadyAuthenticatedException.message,
      type: AlreadyAuthenticatedException.type,
    });
  }
}
