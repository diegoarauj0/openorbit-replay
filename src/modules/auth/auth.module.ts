import { ConnectionsModule } from "../connections/connections.module.js";
import { AuthGateway } from "./gateways/auth.gateway.js";
import { AuthService } from "./services/auth.service.js";
import { AuthGuard } from "./guards/auth.guard.js";
import { APP_GUARD } from "@nestjs/core";
import { Module } from "@nestjs/common";

@Module({
  imports: [ConnectionsModule],
  providers: [AuthGateway, AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
