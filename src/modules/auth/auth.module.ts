import { AuthGateway } from "./gateways/auth.gateway.js";
import { AuthService } from "./services/auth.service.js";
import { PeersModule } from "../peers/peers.module.js";
import { AuthGuard } from "./guards/auth.guard.js";
import { APP_GUARD } from "@nestjs/core";
import { Module } from "@nestjs/common";

@Module({
  imports: [PeersModule],
  providers: [AuthGateway, AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
