import { WsException } from "@nestjs/websockets";

export class ValidationException extends WsException {
  public static readonly message: string = "Invalid WebSocket payload";
  public static readonly type: string = "VALIDATION_ERROR";

  constructor(details: unknown) {
    super({
      message: ValidationException.message,
      type: ValidationException.type,
      details,
    });
  }
}
