import { WsException } from "@nestjs/websockets";

export class PublicKeyInUseException extends WsException {
  public static readonly message: string = "Public key is already in use by another peer";
  public static readonly type: string = "PUBLIC_KEY_IN_USE";

  constructor() {
    super({
      message: PublicKeyInUseException.message,
      type: PublicKeyInUseException.type,
    });
  }
}
