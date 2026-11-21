import { ConnectionService } from "../../connections/services/connection.service.js";
import { ConnectionStatusEnum } from "../../connections/connection.type.js";
import { AUTH_CONSTANT } from "../auth.constant.js";
import { suite } from "../../../shared/suite.js";
import { WsException } from "@nestjs/websockets";
import { Injectable } from "@nestjs/common";
import crypto from "node:crypto";
import WebSocket from "ws";

@Injectable()
export class AuthService {
  private readonly challenges = new Map<string, Buffer<ArrayBuffer>>();

  constructor(private readonly connectionService: ConnectionService) {}

  public async verify(decrypted: Buffer<ArrayBuffer>, client: WebSocket): Promise<void> {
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
      throw new WsException({
        type: "INVALID_CHALLENGE",
        message: "Invalid challenge.",
      });
    }

    this.challenges.delete(connection.id);

    connection.status = ConnectionStatusEnum.AUTHENTICATED;

    this.connectionService.save(connection);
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

    this.connectionService.send(connection, AUTH_CONSTANT.CHALLENGE, {
      requestId,
      data: encrypted,
      enc: sender.enc,
    });
  }
}
