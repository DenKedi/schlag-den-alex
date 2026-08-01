import "dotenv/config";

const splitOrigins = (value: string | undefined) =>
  (value ?? "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 3000),
  clientOrigins: splitOrigins(process.env.CLIENT_ORIGINS),
  mongoUri: process.env.MONGODB_URI?.trim() || undefined,
  mongoDatabase: process.env.MONGODB_DATABASE?.trim() || "schlag_den_alex",
  gamemasterPassword: process.env.GAMEMASTER_PASSWORD ?? "oxenstop",
  tokenSecret: process.env.GAMEMASTER_TOKEN_SECRET ?? "local-development-only-change-me",
  isProduction: process.env.NODE_ENV === "production",
};
