import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { MessageService } from "../services/message.service.js";
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";
import { WebSocket } from "ws";

@WebSocketGateway()
export class MessageGateway {
  constructor(private readonly messageService: MessageService) {}

  @SubscribeMessage(MESSAGE_CONSTANT.SEND)
  public send(@MessageBody() payload: SendMessageDto, @ConnectedSocket() client: WebSocket): void {
    this.messageService.send(payload, client);
  }
}
