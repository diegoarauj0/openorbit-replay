import { ConnectionService } from "../../connections/services/connection.service.js";
import { ConnectionStatusEnum } from "../../connections/types/connection.type.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { WsException } from "@nestjs/websockets";
import { Injectable, Logger } from "@nestjs/common";
import crypto from "node:crypto";
import { WebSocket } from "ws";
import { formatErrorForLog } from "../../../shared/utils/error.util.js";

@Injectable()
export class MessageService {
  private readonly logger = new Logger(MessageService.name);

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
      this.logger.warn(
        `Message not delivered: recipient not connected (requestId=${requestId}, messageId=${messageId})`,
      );

      const payload = {
        reason: "RECIPIENT_NOT_CONNECTED",
        delivered: false,
        requestId,
        messageId,
        to,
      };

      return this.connectionService.send(sender, MESSAGE_CONSTANT.SEND_DELIVERY, payload);
    }

    try {
      for (const recipient of recipients) {
        this.connectionService.send(recipient, MESSAGE_CONSTANT.SEND_RECEIVE, {
          requestId,
          messageId,
          from: sender.publicKey,
          content,
        });
      }

      this.logger.debug(`Message forwarded to recipients (messageId=${messageId}, recipients=${recipients.length})`);
    } catch (error) {
      this.logger.error(
        `Failed to deliver message (requestId=${requestId}, messageId=${messageId})`,
        formatErrorForLog(error),
      );

      return this.connectionService.send(sender, MESSAGE_CONSTANT.SEND_DELIVERY, {
        requestId,
        messageId,
        to,
        delivered: false,
        reason: "DELIVERY_FAILED",
      });
    }

    this.logger.log(
      `Message delivered (requestId=${requestId}, messageId=${messageId}, recipients=${recipients.length})`,
    );

    this.connectionService.send(sender, MESSAGE_CONSTANT.SEND_DELIVERY, {
      requestId,
      messageId,
      to,
      delivered: true,
      reason: null,
    });
  }
}
