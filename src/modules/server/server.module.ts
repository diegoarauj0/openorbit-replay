import { Module } from "@nestjs/common";
import { ServerController } from "./controllers/server.controller.js";

@Module({
  controllers: [ServerController],
})
export class ServerModule {}
