const mongoose = require("mongoose");
const pino = require("pino");

const { createApp } = require("./app");
const { loadConfig } = require("./config");

const logger = pino();

async function main() {
  const config = loadConfig();
  // Without these, a request made while the database is down waits 30 seconds.
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 5000,
    bufferTimeoutMS: 5000,
  });
  // Builds the unique email index before any sign-up can arrive.
  await mongoose.connection.syncIndexes();

  const server = createApp(config, { logger }).listen(config.port, () =>
    logger.info({ port: config.port }, "API listening")
  );

  // Docker sends SIGTERM on stop: finish open requests, then disconnect.
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => {
      logger.info({ signal }, "Shutting down");
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
}

main().catch((error) => {
  logger.fatal(error, "Could not start");
  process.exit(1);
});
