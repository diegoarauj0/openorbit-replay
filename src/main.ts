import { AppModule, ObserveInstrument } from "./app.module.js";
import { wsMessageParser } from "./shared/wsMessageParser.js";
import { BaseWsExceptionFilter } from "@nestjs/websockets";
import { WsAdapter } from "@nestjs/platform-ws";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.useWebSocketAdapter(new WsAdapter(app, { messageParser: wsMessageParser }));
  app.useGlobalFilters(new BaseWsExceptionFilter());
  app.useGlobalPipes(new ValidationPipe());

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
