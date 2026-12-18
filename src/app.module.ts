import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { createObserveModule } from "@nestjs/observe";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "./modules/auth/auth.module.js";
import { PeersModule } from "./modules/peers/peers.module.js";
import { MessagesModule } from "./modules/messages/messages.module.js";
import { ServerModule } from "./modules/server/server.module.js";
import { env } from "./config/env.js";
import { WsThrottlerGuard } from "./shared/guards/wsThrottler.guard.js";

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: env.observe.appKey,
      appSecret: env.observe.appSecret,
      serviceId: "openorbit-reply",
    }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60_000,
          limit: 60,
        },
      ],
    }),
    PeersModule,
    MessagesModule,
    AuthModule,
    ServerModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: WsThrottlerGuard,
    },
  ],
})
export class AppModule {}
