import { AppModule, ObserveInstrument } from "./app.module.js";
import { wsMessageParser } from "./shared/parsers/wsMessage.parser.js";
import { WsAdapter } from "@nestjs/platform-ws";
import { Logger } from "@nestjs/common";
import { WsValidationPipe } from "./shared/pipes/wsValidation.pipe.js";
import { RequestIdPipe } from "./shared/pipes/requestId.pipe.js";
import { formatErrorForLog } from "./shared/utils/error.util.js";
import { NestFactory } from "@nestjs/core";

const logger = new Logger("Bootstrap");

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.useWebSocketAdapter(new WsAdapter(app, { messageParser: wsMessageParser }));
  app.useGlobalPipes(new RequestIdPipe(), new WsValidationPipe());

  const port = process.env.PORT ?? 3000;

  await app.listen(port);

  logger.log(`Application listening on port ${port}`);
}

try {
  await bootstrap();
} catch (error) {
  logger.fatal("Failed to bootstrap application", formatErrorForLog(error));
  process.exitCode = 1;
}
