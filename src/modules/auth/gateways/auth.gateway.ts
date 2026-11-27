import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WsException } from "@nestjs/websockets";
import { isOptionalAuth } from "../decorators/isOptionalAuth.decorator.js";
import { AuthenticateDto, VerifyDto } from "../auth.dto.js";
import { AuthService } from "../services/auth.service.js";
import { AUTH_CONSTANT } from "../auth.constant.js";
import WebSocket from "ws";

@WebSocketGateway()
export class AuthGateway {
  constructor(private readonly authService: AuthService) {}

  @isOptionalAuth()
  @SubscribeMessage(AUTH_CONSTANT.AUTHENTICATE)
  public authenticate(@MessageBody() payload: AuthenticateDto, @ConnectedSocket() client: WebSocket): void {
    void this.authService.authenticate(payload.publicKey, payload.requestId, client);
  }

  @isOptionalAuth()
  @SubscribeMessage(AUTH_CONSTANT.VERIFY)
  public verify(@MessageBody() payload: VerifyDto, @ConnectedSocket() client: WebSocket): void {
    void this.authService.verify(payload.decrypted, payload.requestId, client);
  }
}
