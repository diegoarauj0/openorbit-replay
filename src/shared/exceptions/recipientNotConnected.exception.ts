import { WsException } from "@nestjs/websockets";

export class RecipientNotConnectedException extends WsException {
  public static readonly message: string = "Recipient not connected";
  public static readonly type: string = "RECIPIENT_NOT_CONNECTED";

  constructor() {
    super({
      message: RecipientNotConnectedException.message,
      type: RecipientNotConnectedException.type,
    });
  }
}
