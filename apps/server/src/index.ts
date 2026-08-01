import { config } from "./config.js";
import { createApplication } from "./app.js";
import { createSessionRepository } from "./repository.js";

const repository = await createSessionRepository(config.mongoUri, config.mongoDatabase);
const appOptions = {
  clientOrigins: config.clientOrigins,
  gamemasterPassword: config.gamemasterPassword,
  tokenSecret: config.tokenSecret,
  repository,
};
const { httpServer, io } = createApplication(appOptions);

httpServer.listen(config.port, () => {
  console.log("Schlag den Alex server listening on port " + config.port);
});

const shutdown = async () => {
  io.close();
  httpServer.close();
  await repository.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
