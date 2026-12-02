import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";
import { UseFilters } from "@nestjs/common";
import { WsExceptionFilter } from "../../../shared/filters/wsException.filter.js";
import { isOptionalAuth } from "../decorators/isOptionalAuth.decorator.js";
import { AuthenticateDto, VerifyDto } from "../auth.dto.js";
import { AuthService } from "../services/auth.service.js";
import { AUTH_CONSTANT } from "../auth.constant.js";
import WebSocket from "ws";

@UseFilters(new WsExceptionFilter())
@WebSocketGateway()
export class AuthGateway {
  constructor(private readonly authService: AuthService) {}

  @isOptionalAuth()
  @SubscribeMessage(AUTH_CONSTANT.AUTHENTICATE)
  public async authenticate(
    @MessageBody() payload: AuthenticateDto,
    @ConnectedSocket() client: WebSocket,
  ): Promise<void> {
    await this.authService.authenticate(payload.publicKey, payload.requestId, client);
  }

  @isOptionalAuth()
  @SubscribeMessage(AUTH_CONSTANT.VERIFY)
  public async verify(@MessageBody() payload: VerifyDto, @ConnectedSocket() client: WebSocket): Promise<void> {
    await this.authService.verify(payload.decrypted, payload.requestId, client);
  }

  @isOptionalAuth()
  @SubscribeMessage(AUTH_CONSTANT.LOGOUT)
  public logout(@ConnectedSocket() client: WebSocket): void {
    this.authService.logout(client);
  }
}
