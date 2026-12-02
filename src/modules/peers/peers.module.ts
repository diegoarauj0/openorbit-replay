import { PeerGateway } from "./gateways/peer.gateway.js";
import { PeerService } from "./services/peer.service.js";
import { Module } from "@nestjs/common";

@Module({ providers: [PeerGateway, PeerService], exports: [PeerService] })
export class PeersModule {}
