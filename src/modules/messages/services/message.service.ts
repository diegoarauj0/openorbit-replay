import { PeerService } from "../../peers/services/peer.service.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { SendMessageDto } from "../message.dto.js";
import { Injectable, Logger } from "@nestjs/common";
import { WebSocket } from "ws";
import { formatErrorForLog } from "../../../shared/utils/error.util.js";
import { InvalidPeerException } from "../../../shared/exceptions/invalidPeer.exception.js";
import { RecipientNotConnectedException } from "../../../shared/exceptions/recipientNotConnected.exception.js";
import { DeliveryFailedException } from "../../../shared/exceptions/deliveryFailed.exception.js";

@Injectable()
export class MessageService {
  private readonly logger = new Logger(MessageService.name);

  constructor(private readonly peerService: PeerService) {}

  public send({ to, content, requestId }: SendMessageDto, client: WebSocket): void {
    const sender = this.peerService.findPeerByClient(client);

    if (sender === null) {
      throw new InvalidPeerException();
    }

    const recipient = this.peerService.findAuthenticatedPeerByPublicKey(to);

    if (recipient === null) {
      this.logger.warn(`Message not delivered: recipient not connected (requestId=${requestId})`);

      throw new RecipientNotConnectedException();
    }

    try {
      this.peerService.send(recipient, MESSAGE_CONSTANT.SEND_RECEIVE, {
        requestId,
        from: sender.publicKey,
        content,
      });
    } catch (error) {
      this.logger.error(`Failed to deliver message (requestId=${requestId})`, formatErrorForLog(error));

      throw new DeliveryFailedException();
    }

    this.logger.log(`Message delivered (requestId=${requestId}, peerId=${recipient.id})`);

    this.peerService.send(sender, MESSAGE_CONSTANT.SEND_DELIVERED, {
      requestId,
      to,
    });
  }
}
