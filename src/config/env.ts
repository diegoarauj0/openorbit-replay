import { config } from "dotenv";

config({ path: ".env" });

const corsOrigins = process.env.CORS_ORIGINS?.trim() || "*";

export const env = {
  port: Number(process.env.PORT ?? 3000),
  trustProxy: process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1",
  cors: {
    origins:
      corsOrigins === "*"
        ? "*"
        : corsOrigins
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean),
  },
  observe: {
    appKey: process.env.OBSERVE_APP_KEY ?? "YOUR_APP_KEY",
    appSecret: process.env.OBSERVE_APP_SECRET ?? "YOUR_APP_SECRET",
  },
};
