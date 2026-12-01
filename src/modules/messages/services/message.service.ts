import { PeerService } from "../../peers/services/peer.service.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { WsException } from "@nestjs/websockets";
import { Injectable, Logger } from "@nestjs/common";
import { WebSocket } from "ws";
import { formatErrorForLog } from "../../../shared/utils/error.util.js";

@Injectable()
export class MessageService {
  private readonly logger = new Logger(MessageService.name);

  constructor(private readonly peerService: PeerService) {}

  public send({ to, content, requestId }: SendMessageDto, client: WebSocket): void {
    const sender = this.peerService.findPeerByClient(client);

    if (sender === null) {
      throw new WsException({
        type: "INVALID_PEER",
        message: "Invalid peer.",
      });
    }

    const recipient = this.peerService.findAuthenticatedPeerByPublicKey(to);

    if (recipient === null) {
      this.logger.warn(`Message not delivered: recipient not connected (requestId=${requestId})`);

      throw new WsException({
        type: "RECIPIENT_NOT_CONNECTED",
        message: "Recipient not connected.",
      });
    }

    try {
      this.peerService.send(recipient, MESSAGE_CONSTANT.SEND_RECEIVE, {
        requestId,
        from: sender.publicKey,
        content,
      });
    } catch (error) {
      this.logger.error(`Failed to deliver message (requestId=${requestId})`, formatErrorForLog(error));

      throw new WsException({
        type: "DELIVERY_FAILED",
        message: "Failed to deliver message.",
      });
    }

    this.logger.log(`Message delivered (requestId=${requestId}, peerId=${recipient.id})`);

    this.peerService.send(sender, MESSAGE_CONSTANT.SEND_DELIVERED, {
      requestId,
      to,
    });
  }
}
