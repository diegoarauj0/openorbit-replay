import { AppModule, ObserveInstrument } from "./app.module.js";
import { wsMessageParser } from "./shared/parsers/wsMessage.parser.js";
import { WsCorsAdapter } from "./shared/adapters/wsCors.adapter.js";
import { Logger } from "@nestjs/common";
import { WsValidationPipe } from "./shared/pipes/wsValidation.pipe.js";
import { RequestIdPipe } from "./shared/pipes/requestId.pipe.js";
import { formatErrorForLog } from "./shared/utils/error.util.js";
import { env } from "./config/env.js";
import { NestFactory } from "@nestjs/core";

const logger = new Logger("Bootstrap");

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableCors({ origin: env.cors.origins });
  app.useWebSocketAdapter(new WsCorsAdapter(app, { messageParser: wsMessageParser }));
  app.useGlobalPipes(new RequestIdPipe(), new WsValidationPipe());

  const port = env.port;

  await app.listen(port);

  logger.log(`Application listening on port ${port}`);
}

try {
  await bootstrap();
} catch (error) {
  logger.fatal("Failed to bootstrap application", formatErrorForLog(error));
  process.exitCode = 1;
}
