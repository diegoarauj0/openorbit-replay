import { PeerService } from "../../peers/services/peer.service.js";
import { PeerStatusEnum } from "../../peers/types/peer.type.js";
import { AUTH_CONSTANT } from "../auth.constant.js";
import { Injectable, Logger } from "@nestjs/common";
import { suite } from "../../../shared/suite.js";
import { WsException } from "@nestjs/websockets";
import crypto from "node:crypto";
import WebSocket from "ws";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  private readonly challenges = new Map<string, Buffer<ArrayBuffer>>();

  constructor(private readonly peerService: PeerService) {}

  public async verify(decrypted: Uint8Array, requestId: string, client: WebSocket): Promise<void> {
    const peer = this.peerService.findPeerByClient(client);

    if (peer === null) {
      throw new WsException({
        type: "INVALID_PEER",
        message: "Invalid peer.",
      });
    }

    if (peer.status !== PeerStatusEnum.AUTHENTICATING) {
      throw new WsException({
        type: "INVALID_PEER_STATUS",
        message: "Peer is not authenticating.",
      });
    }

    const challenge = this.challenges.get(peer.id);

    if (!challenge || !challenge.equals(decrypted)) {
      this.logger.warn(`Challenge verification failed (peerId=${peer.id}, requestId=${requestId})`);
      return this.peerService.send(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: false, requestId });
    }

    const owner = this.peerService.findAuthenticatedPeerByPublicKey(peer.publicKey!);
    this.challenges.delete(peer.id);

    if (owner !== null && owner.id !== peer.id) {
      peer.status = PeerStatusEnum.CONNECTED;

      delete peer.publicKey;

      this.peerService.save(peer);

      this.logger.warn(
        `Public key already in use: authentication rejected (peerId=${peer.id}, requestId=${requestId})`,
      );

      return this.peerService.send(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: false, requestId });
    }

    peer.status = PeerStatusEnum.AUTHENTICATED;

    this.peerService.save(peer);

    this.logger.log(`Peer authenticated (peerId=${peer.id}, requestId=${requestId})`);
    this.peerService.send(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: true, requestId });
  }

  public async authenticate(publicKey: Uint8Array, requestId: string, client: WebSocket): Promise<void> {
    const peer = this.peerService.findPeerByClient(client);

    if (peer === null) {
      throw new WsException({
        type: "INVALID_PEER",
        message: "Invalid peer.",
      });
    }

    if (peer.status === PeerStatusEnum.AUTHENTICATED) {
      throw new WsException({
        type: "ALREADY_AUTHENTICATED",
        message: "Peer is already authenticated.",
      });
    }

    if (this.peerService.findAuthenticatedPeerByPublicKey(publicKey) !== null) {
      throw new WsException({
        type: "PUBLIC_KEY_IN_USE",
        message: "Public key is already in use by another peer.",
      });
    }

    this.logger.debug(`Authentication started (peerId=${peer.id}, requestId=${requestId})`);

    const bytes = crypto.randomBytes(32);

    const cryptoKey = await suite.kem.deserializePublicKey(publicKey);

    const sender = await suite.createSenderContext({
      recipientPublicKey: cryptoKey,
    });

    const encrypted = await sender.seal(bytes);

    this.challenges.set(peer.id, bytes);

    peer.publicKey = publicKey;
    peer.status = PeerStatusEnum.AUTHENTICATING;

    this.peerService.save(peer);

    this.logger.log(`Authentication challenge sent (peerId=${peer.id}, requestId=${requestId})`);

    this.peerService.send(peer, AUTH_CONSTANT.AUTHENTICATE_CHALLENGE, {
      requestId,
      data: encrypted,
      enc: sender.enc,
    });
  }

  public logout(client: WebSocket): void {
    const peer = this.peerService.findPeerByClient(client);

    if (peer === null) return;

    this.challenges.delete(peer.id);

    if (peer.status === PeerStatusEnum.CONNECTED && peer.publicKey === undefined) {
      return;
    }

    peer.status = PeerStatusEnum.CONNECTED;
    delete peer.publicKey;

    this.peerService.save(peer);

    this.logger.log(`Peer authentication removed (peerId=${peer.id})`);
  }
}
