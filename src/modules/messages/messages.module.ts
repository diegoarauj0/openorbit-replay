import { ConnectionsModule } from "../connections/connections.module.js";
import { MessageGateway } from "./gateways/message.gateway.js";
import { MessageService } from "./services/message.service.js";
import { Module } from "@nestjs/common";

@Module({
  imports: [ConnectionsModule],
  providers: [MessageGateway, MessageService],
})
export class MessagesModule {}
