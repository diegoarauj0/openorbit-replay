import { Module } from "@nestjs/common";
import { createObserveModule } from "@nestjs/observe";
import { AuthModule } from "./modules/auth/auth.module.js";
import { ConnectionsModule } from "./modules/connections/connections.module.js";
import { MessagesModule } from "./modules/messages/messages.module.js";

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? "YOUR_APP_KEY",
      appSecret: process.env.OBSERVE_APP_SECRET ?? "YOUR_APP_SECRET",
      serviceId: "openorbit-reply",
    }),
    ConnectionsModule,
    MessagesModule,
    AuthModule,
  ],
})
export class AppModule {}
