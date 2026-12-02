import { FindAllPeersDto, FindPeerByPublicKeyDto } from "../peer.dto.js";
import { WsExceptionFilter } from "../../../shared/filters/wsException.filter.js";
import { PeerService } from "../services/peer.service.js";
import { PEER_CONSTANT } from "../peer.constant.js";
import { Logger, UseFilters } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import * as ws from "@nestjs/websockets";
import { WebSocket } from "ws";

@UseFilters(new WsExceptionFilter())
@ws.WebSocketGateway()
export class PeerGateway implements ws.OnGatewayConnection, ws.OnGatewayDisconnect {
  private readonly logger = new Logger(PeerGateway.name);

  constructor(private readonly peerService: PeerService) {}

  public handleConnection(client: WebSocket) {
    this.peerService.addPeer(client);
    this.logger.log("WebSocket client connected");
  }

  public handleDisconnect(client: WebSocket) {
    this.peerService.removePeerByClient(client);
    this.logger.log("WebSocket client disconnected");
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ws.SubscribeMessage(PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY)
  public findPeerByPublicKey(
    @ws.MessageBody() payload: FindPeerByPublicKeyDto,
    @ws.ConnectedSocket() client: WebSocket,
  ): void {
    this.logger.debug(`Finding peer by public key (requestId=${payload.requestId})`);
    this.peerService.sendPeerByPublicKey(payload.publicKey, payload.requestId, client);
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ws.SubscribeMessage(PEER_CONSTANT.FIND_ALL_PEERS)
  public findAllPeers(@ws.MessageBody() payload: FindAllPeersDto, @ws.ConnectedSocket() client: WebSocket): void {
    this.logger.debug(`Listing peers (requestId=${payload.requestId}, start=${payload.start}, limit=${payload.limit})`);
    this.peerService.sendAllPeers(payload.start, payload.limit, payload.requestId, client);
  }
}
