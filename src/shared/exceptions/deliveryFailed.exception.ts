import { WsException } from "@nestjs/websockets";

export class DeliveryFailedException extends WsException {
  public static readonly message: string = "Failed to deliver message";
  public static readonly type: string = "DELIVERY_FAILED";

  constructor() {
    super({
      message: DeliveryFailedException.message,
      type: DeliveryFailedException.type,
    });
  }
}
