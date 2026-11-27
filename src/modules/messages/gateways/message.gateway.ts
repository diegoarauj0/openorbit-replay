import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { MessageService } from "../services/message.service.js";
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";
import { Logger, UseFilters } from "@nestjs/common";
import { WsExceptionFilter } from "../../../shared/filters/wsException.filter.js";
import { WebSocket } from "ws";

@UseFilters(new WsExceptionFilter())
@WebSocketGateway()
export class MessageGateway {
  private readonly logger = new Logger(MessageGateway.name);

  constructor(private readonly messageService: MessageService) {}

  @SubscribeMessage(MESSAGE_CONSTANT.SEND)
  public send(@MessageBody() payload: SendMessageDto, @ConnectedSocket() client: WebSocket): void {
    this.logger.debug(`Received message send request (requestId=${payload.requestId})`);
    this.messageService.send(payload, client);
  }
}
