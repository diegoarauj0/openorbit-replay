import { isOptionalAuth } from "../../auth/decorators/isOptionalAuth.decorator.js";
import { CONNECTION_CONSTANT } from "../connection.constant.js";
import { FindAllConnectionsDto, FindConnectionByPublicKeyDto } from "../connection.dto.js";
import { ConnectionService } from "../services/connection.service.js";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
} from "@nestjs/websockets";
import { WebSocket } from "ws";

@WebSocketGateway()
export class ConnectionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  constructor(private readonly connectionService: ConnectionService) {}

  public handleConnection(client: WebSocket) {
    this.connectionService.addConnection(client);
  }

  public handleDisconnect(client: WebSocket) {
    this.connectionService.removeConnectionByClient(client);
  }

  @isOptionalAuth()
  @SubscribeMessage(CONNECTION_CONSTANT.FIND_CONNECTION_BY_PUBLIC_KEY)
  public findConnectionByPublicKey(
    @MessageBody() payload: FindConnectionByPublicKeyDto,
    @ConnectedSocket() client: WebSocket,
  ): void {
    this.connectionService.sendConnectionByPublicKey(payload.publicKey, payload.requestId, client);
  }

  @isOptionalAuth()
  @SubscribeMessage(CONNECTION_CONSTANT.FIND_ALL_CONNECTIONS)
  public findAllConnections(@MessageBody() payload: FindAllConnectionsDto, @ConnectedSocket() client: WebSocket): void {
    this.connectionService.sendAllConnections(payload.start, payload.limit, payload.requestId, client);
  }
}
