import { FindAllConnectionsDto, FindConnectionByPublicKeyDto } from "../connection.dto.js";
import { isOptionalAuth } from "../../auth/decorators/isOptionalAuth.decorator.js";
import { WsExceptionFilter } from "../../../shared/filters/wsException.filter.js";
import { ConnectionService } from "../services/connection.service.js";
import { CONNECTION_CONSTANT } from "../connection.constant.js";
import { Logger, UseFilters } from "@nestjs/common";
import * as ws from "@nestjs/websockets";
import { WebSocket } from "ws";

@UseFilters(new WsExceptionFilter())
@ws.WebSocketGateway()
export class ConnectionGateway implements ws.OnGatewayConnection, ws.OnGatewayDisconnect {
  private readonly logger = new Logger(ConnectionGateway.name);

  constructor(private readonly connectionService: ConnectionService) {}

  public handleConnection(client: WebSocket) {
    this.connectionService.addConnection(client);
    this.logger.log("WebSocket client connected");
  }

  public handleDisconnect(client: WebSocket) {
    this.connectionService.removeConnectionByClient(client);
    this.logger.log("WebSocket client disconnected");
  }

  @isOptionalAuth()
  @ws.SubscribeMessage(CONNECTION_CONSTANT.FIND_CONNECTION_BY_PUBLIC_KEY)
  public findConnectionByPublicKey(
    @ws.MessageBody() payload: FindConnectionByPublicKeyDto,
    @ws.ConnectedSocket() client: WebSocket,
  ): void {
    this.logger.debug(`Finding connection by public key (requestId=${payload.requestId})`);
    this.connectionService.sendConnectionByPublicKey(payload.publicKey, payload.requestId, client);
  }

  @isOptionalAuth()
  @ws.SubscribeMessage(CONNECTION_CONSTANT.FIND_ALL_CONNECTIONS)
  public findAllConnections(
    @ws.MessageBody() payload: FindAllConnectionsDto,
    @ws.ConnectedSocket() client: WebSocket,
  ): void {
    this.logger.debug(
      `Listing connections (requestId=${payload.requestId}, start=${payload.start}, limit=${payload.limit})`,
    );
    this.connectionService.sendAllConnections(payload.start, payload.limit, payload.requestId, client);
  }
}
