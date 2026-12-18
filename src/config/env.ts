import { config } from "dotenv";
import { z } from "zod";

config({ path: ".env" });

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : value;
};

const envSchema = z.object({
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(3000),
  ),
  TRUST_PROXY: z.preprocess(
    emptyToUndefined,
    z
      .enum(["true", "1", "false", "0"])
      .default("false")
      .transform((value) => value === "true" || value === "1"),
  ),
  CORS_ORIGINS: z.preprocess(emptyToUndefined, z.string().trim().default("*")),
  SERVER_NAME: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  SERVER_VERSION: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default("0.1.0-beta.0"),
  ),
  SERVER_LOCATION: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).optional(),
  ),
  OBSERVE_APP_KEY: z.string().default("YOUR_APP_KEY"),
  OBSERVE_APP_SECRET: z.string().default("YOUR_APP_SECRET"),
});

const parsed = envSchema.parse(process.env);

const corsOrigins = parsed.CORS_ORIGINS;

export const env = {
  port: parsed.PORT,
  trustProxy: parsed.TRUST_PROXY,
  cors: {
    origins:
      corsOrigins === "*"
        ? "*"
        : corsOrigins
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean),
  },
  server: {
    name: parsed.SERVER_NAME ?? null,
    version: parsed.SERVER_VERSION ?? null,
    location: parsed.SERVER_LOCATION ?? null,
  },
  observe: {
    appKey: parsed.OBSERVE_APP_KEY,
    appSecret: parsed.OBSERVE_APP_SECRET,
  },
};
