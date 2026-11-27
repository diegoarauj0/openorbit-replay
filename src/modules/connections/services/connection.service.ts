import { ConnectionStatusEnum, InterfaceConnection } from "../types/connection.type.js";
import { CONNECTION_CONSTANT } from "../connection.constant.js";
import { bytesToHexDeep } from "../../../shared/utils/bytes.util.js";
import { resolveRequestId } from "../../../shared/utils/requestId.util.js";
import { WsException } from "@nestjs/websockets";
import { Injectable, Logger } from "@nestjs/common";
import { WebSocket } from "ws";

@Injectable()
export class ConnectionService {
  private readonly logger = new Logger(ConnectionService.name);

  private readonly connections: Map<string, InterfaceConnection> = new Map();
  private readonly connectionsByPublicKey: Map<string, Set<string>> = new Map();
  private readonly publicKeyByConnectionId: Map<string, string> = new Map();
  private readonly connectionsByClient: Map<WebSocket, string> = new Map();
  private readonly connectionArray: string[] = [];

  public addConnection(client: WebSocket): void {
    const connectionId = crypto.randomUUID();

    this.connectionsByClient.set(client, connectionId);

    this.connections.set(connectionId, {
      id: connectionId,
      socket: client,
      status: ConnectionStatusEnum.CONNECTED,
      connectedAt: new Date(),
    });

    this.connectionArray.push(connectionId);

    this.logger.debug(`Connection created (connectionId=${connectionId})`);
  }

  public removeConnectionByClient(client: WebSocket): void {
    const connectionId = this.connectionsByClient.get(client);

    if (!connectionId) {
      return this.logger.warn("Received disconnect for an unknown client");
    }

    const publicKey = this.publicKeyByConnectionId.get(connectionId);

    this.connections.delete(connectionId);
    this.connectionsByClient.delete(client);

    if (publicKey) {
      const connectionIds = this.connectionsByPublicKey.get(publicKey);

      connectionIds?.delete(connectionId);

      if (connectionIds?.size === 0) {
        this.connectionsByPublicKey.delete(publicKey);
      }

      this.publicKeyByConnectionId.delete(connectionId);
    }

    const index = this.connectionArray.indexOf(connectionId);

    if (index !== -1) {
      this.connectionArray.splice(index, 1);
    }

    this.logger.debug(`Connection removed (connectionId=${connectionId})`);
  }

  public findConnectionByClient(client: WebSocket): InterfaceConnection | null {
    return this.connections.get(this.connectionsByClient.get(client) ?? "") ?? null;
  }

  public findConnectionsByPublicKey(publicKey: Buffer<ArrayBuffer>): InterfaceConnection[] {
    const connectionIds = this.connectionsByPublicKey.get(publicKey.toString("hex")) ?? [];
    const connections: InterfaceConnection[] = [];

    for (const id of connectionIds) {
      const connection = this.connections.get(id);

      if (connection) {
        connections.push(connection);
      }
    }

    return connections;
  }

  public findAuthenticatedConnectionByPublicKey(publicKey: Buffer): InterfaceConnection | null {
    const connectionIds = this.connectionsByPublicKey.get(publicKey.toString("hex")) ?? [];

    for (const id of connectionIds) {
      const connection = this.connections.get(id);

      if (connection?.status === ConnectionStatusEnum.AUTHENTICATED) {
        return connection;
      }
    }

    return null;
  }

  public save(connection: InterfaceConnection): void {
    const oldConnection = this.connections.get(connection.id);

    if (oldConnection === undefined) {
      throw new Error("connection not found.");
    }

    const oldPublicKey = this.publicKeyByConnectionId.get(connection.id);
    const newPublicKey = connection.publicKey?.toString("hex");

    if (oldPublicKey !== newPublicKey) {
      if (oldPublicKey) {
        const oldConnectionIds = this.connectionsByPublicKey.get(oldPublicKey);

        oldConnectionIds?.delete(connection.id);

        if (oldConnectionIds?.size === 0) {
          this.connectionsByPublicKey.delete(oldPublicKey);
        }
      }

      if (newPublicKey) {
        const newConnectionIds = this.connectionsByPublicKey.get(newPublicKey) ?? new Set<string>();

        newConnectionIds.add(connection.id);

        this.connectionsByPublicKey.set(newPublicKey, newConnectionIds);
        this.publicKeyByConnectionId.set(connection.id, newPublicKey);
      } else {
        this.publicKeyByConnectionId.delete(connection.id);
      }
    }

    this.connections.set(connection.id, connection);
  }

  public findAllConnections(start: number, limit: number): InterfaceConnection[] {
    if (!Number.isInteger(start) || !Number.isInteger(limit) || start < 0 || limit <= 0) {
      return [];
    }

    this.logger.debug(`Listing connections (start=${start}, limit=${limit}, total=${this.connectionArray.length})`);

    const connectionIds = this.connectionArray.slice(start, start + limit);
    const connections: InterfaceConnection[] = [];

    for (const id of connectionIds) {
      const connection = this.connections.get(id);

      if (connection) {
        connections.push(connection);
      }
    }

    return connections;
  }

  public sendConnectionByPublicKey(publicKey: Buffer<ArrayBuffer>, requestId: string, client: WebSocket): void {
    const connection = this.findConnectionByClient(client);

    if (connection === null) {
      throw new WsException({
        type: "INVALID_CONNECTION",
        message: "Invalid connection.",
      });
    }

    const exists = this.findAuthenticatedConnectionByPublicKey(publicKey) !== null;

    this.send(connection, CONNECTION_CONSTANT.FIND_CONNECTION_BY_PUBLIC_KEY_RESPONSE, {
      requestId,
      publicKey,
      exists,
    });
  }

  public sendAllConnections(start: number, limit: number, requestId: string, client: WebSocket): void {
    const connection = this.findConnectionByClient(client);

    if (connection === null) {
      throw new WsException({
        type: "INVALID_CONNECTION",
        message: "Invalid connection.",
      });
    }

    const connections = this.findAllConnections(start, limit);

    this.send(connection, CONNECTION_CONSTANT.FIND_ALL_CONNECTIONS_RESPONSE, {
      requestId,
      connections: connections.map(({ publicKey, id, connectedAt }) => ({ publicKey, id, connectedAt })),
      limit,
      start,
    });
  }

  public send(connection: InterfaceConnection, event: string, payload: object): void {
    const data = { ...payload, requestId: resolveRequestId(payload) };

    this.logger.verbose(`Sending WebSocket event (event=${event}, connectionId=${connection.id})`);
    connection.socket.send(JSON.stringify({ event, data: bytesToHexDeep(data) }));
  }
}
