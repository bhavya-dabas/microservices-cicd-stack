const express = require("express");
const helmet = require("helmet");
const pinoHttp = require("pino-http");
const { rateLimit } = require("express-rate-limit");

const { healthRoutes, userRoutes } = require("./routes");

function createApp(config, { logger } = {}) {
  const app = express();

  // Exactly one proxy (NGINX) sits in front, so trust one X-Forwarded-For hop.
  app.set("trust proxy", 1);
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url.startsWith("/api/health") },
      redact: ["req.headers.authorization", "req.headers.cookie"],
    })
  );
  app.use(helmet());
  app.use("/api/health", healthRoutes());

  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 100,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    })
  );
  app.use(express.json({ limit: "10kb" }));
  app.use("/api/user", userRoutes(config));

  app.use((req, res) => res.status(404).json({ error: "Not found." }));
  // Express recognises an error handler by its four parameters.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) req.log.error(error);
    res
      .status(status)
      .json({ error: status === 500 ? "Something went wrong." : "Bad request." });
  });

  return app;
}

module.exports = { createApp };
