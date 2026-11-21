import { ConnectionService } from "../../connections/services/connection.service.js";
import { ConnectionStatusEnum } from "../../connections/connection.type.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { WsException } from "@nestjs/websockets";
import { Injectable } from "@nestjs/common";
import crypto from "node:crypto";
import { WebSocket } from "ws";

@Injectable()
export class MessageService {
  constructor(private readonly connectionService: ConnectionService) {}

  public send({ to, content, requestId }: SendMessageDto, client: WebSocket): void {
    const sender = this.connectionService.findConnectionByClient(client);

    if (sender === null) {
      throw new WsException({
        type: "INVALID_CONNECTION",
        message: "Invalid connection.",
      });
    }

    const messageId = crypto.randomUUID();
    const connections = this.connectionService.findConnectionsByPublicKey(to);
    const recipients = connections.filter((connection) => connection.status === ConnectionStatusEnum.AUTHENTICATED);

    if (recipients.length === 0) {
      const payload = {
        reason: "RECIPIENT_NOT_CONNECTED",
        delivered: false,
        requestId,
        messageId,
        to,
      };

      return this.connectionService.send(sender, MESSAGE_CONSTANT.DELIVERY, payload);
    }

    try {
      for (const recipient of recipients) {
        this.connectionService.send(recipient, MESSAGE_CONSTANT.RECEIVE, {
          requestId,
          messageId,
          from: sender.publicKey,
          content,
        });
      }
    } catch {
      return this.connectionService.send(sender, MESSAGE_CONSTANT.DELIVERY, {
        requestId,
        messageId,
        to,
        delivered: false,
        reason: "DELIVERY_FAILED",
      });
    }

    this.connectionService.send(sender, MESSAGE_CONSTANT.DELIVERY, {
      requestId,
      messageId,
      to,
      delivered: true,
      reason: null,
    });
  }
}
