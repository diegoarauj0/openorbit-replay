import { PeersModule } from "../peers/peers.module.js";
import { MessageGateway } from "./gateways/message.gateway.js";
import { MessageService } from "./services/message.service.js";
import { Module } from "@nestjs/common";

@Module({
  imports: [PeersModule],
  providers: [MessageGateway, MessageService],
})
export class MessagesModule {}
