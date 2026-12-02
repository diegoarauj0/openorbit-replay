import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";
import { WsExceptionFilter } from "../../../shared/filters/wsException.filter.js";
import { MessageService } from "../services/message.service.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { Logger, UseFilters } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { SendMessageDto } from "../message.dto.js";
import { WebSocket } from "ws";

@UseFilters(new WsExceptionFilter())
@WebSocketGateway()
export class MessageGateway {
  private readonly logger = new Logger(MessageGateway.name);

  constructor(private readonly messageService: MessageService) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @SubscribeMessage(MESSAGE_CONSTANT.SEND)
  public send(@MessageBody() payload: SendMessageDto, @ConnectedSocket() client: WebSocket): void {
    this.logger.debug(`Received message send request (requestId=${payload.requestId})`);
    this.messageService.send(payload, client);
  }
}
