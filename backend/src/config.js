// Reads and checks settings once, so a missing one stops the server at start-up
// instead of failing on the first request.
function loadConfig(env = process.env) {
  const missing = ["JWT_SECRET", "MONGO_URI"].filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }
  if (env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }

  return {
    port: Number(env.PORT || 3000),
    mongoUri: env.MONGO_URI,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN || "1h",
  };
}

module.exports = { loadConfig };
