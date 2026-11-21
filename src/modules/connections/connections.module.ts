import { ConnectionGateway } from "./gateways/connection.gateway.js";
import { ConnectionService } from "./services/connection.service.js";
import { Module } from "@nestjs/common";

@Module({ providers: [ConnectionGateway, ConnectionService], exports: [ConnectionService] })
export class ConnectionsModule {}
