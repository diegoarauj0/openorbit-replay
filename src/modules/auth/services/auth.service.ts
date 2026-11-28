import { ConnectionService } from "../../connections/services/connection.service.js";
import { ConnectionStatusEnum } from "../../connections/types/connection.type.js";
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

  constructor(private readonly connectionService: ConnectionService) {}

  public async verify(decrypted: Buffer<ArrayBuffer>, requestId: string, client: WebSocket): Promise<void> {
    const connection = this.connectionService.findConnectionByClient(client);

    if (connection === null) {
      throw new WsException({
        type: "INVALID_CONNECTION",
        message: "Invalid connection.",
      });
    }

    if (connection.status !== ConnectionStatusEnum.AUTHENTICATING) {
      throw new WsException({
        type: "INVALID_CONNECTION_STATUS",
        message: "Connection is not authenticating.",
      });
    }

    const challenge = this.challenges.get(connection.id);

    if (!challenge || !challenge.equals(decrypted)) {
      this.logger.warn(`Challenge verification failed (connectionId=${connection.id}, requestId=${requestId})`);
      return this.connectionService.send(connection, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: false, requestId });
    }

    const owner = this.connectionService.findAuthenticatedConnectionByPublicKey(connection.publicKey!);
    this.challenges.delete(connection.id);

    if (owner !== null && owner.id !== connection.id) {
      connection.status = ConnectionStatusEnum.CONNECTED;

      delete connection.publicKey;

      this.connectionService.save(connection);

      this.logger.warn(
        `Public key already in use: authentication rejected (connectionId=${connection.id}, requestId=${requestId})`,
      );

      return this.connectionService.send(connection, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: false, requestId });
    }

    connection.status = ConnectionStatusEnum.AUTHENTICATED;

    this.connectionService.save(connection);

    this.logger.log(`Connection authenticated (connectionId=${connection.id}, requestId=${requestId})`);
    this.connectionService.send(connection, AUTH_CONSTANT.VERIFY_CONFIRMATION, { accepted: true, requestId });
  }

  public async authenticate(publicKey: Buffer<ArrayBuffer>, requestId: string, client: WebSocket): Promise<void> {
    const connection = this.connectionService.findConnectionByClient(client);

    if (connection === null) {
      throw new WsException({
        type: "INVALID_CONNECTION",
        message: "Invalid connection.",
      });
    }

    if (connection.status === ConnectionStatusEnum.AUTHENTICATED) {
      throw new WsException({
        type: "ALREADY_AUTHENTICATED",
        message: "Connection is already authenticated.",
      });
    }

    if (this.connectionService.findAuthenticatedConnectionByPublicKey(publicKey) !== null) {
      throw new WsException({
        type: "PUBLIC_KEY_IN_USE",
        message: "Public key is already in use by another connection.",
      });
    }

    this.logger.debug(`Authentication started (connectionId=${connection.id}, requestId=${requestId})`);

    const bytes = crypto.randomBytes(32);

    const cryptoKey = await suite.kem.deserializePublicKey(publicKey);

    const sender = await suite.createSenderContext({
      recipientPublicKey: cryptoKey,
    });

    const encrypted = await sender.seal(bytes);

    this.challenges.set(connection.id, bytes);

    connection.publicKey = publicKey;
    connection.status = ConnectionStatusEnum.AUTHENTICATING;

    this.connectionService.save(connection);

    this.logger.log(`Authentication challenge sent (connectionId=${connection.id}, requestId=${requestId})`);

    this.connectionService.send(connection, AUTH_CONSTANT.AUTHENTICATE_CHALLENGE, {
      requestId,
      data: encrypted,
      enc: sender.enc,
    });
  }

  public logout(client: WebSocket): void {
    const connection = this.connectionService.findConnectionByClient(client);

    if (connection === null) {
      return;
    }

    this.challenges.delete(connection.id);

    if (connection.status === ConnectionStatusEnum.CONNECTED && connection.publicKey === undefined) {
      return;
    }

    connection.status = ConnectionStatusEnum.CONNECTED;
    delete connection.publicKey;

    this.connectionService.save(connection);

    this.logger.log(`Connection authentication removed (connectionId=${connection.id})`);
  }
}
