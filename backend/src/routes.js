const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const User = require("./user");
const { createToken, requireAuth } = require("./auth");
const { schemas, validate } = require("./validate");

const BCRYPT_ROUNDS = 10;
const DUPLICATE_KEY = 11000;
// Compared against when an email is unknown, so that login takes as long as it
// does for a real account and does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", BCRYPT_ROUNDS);

function healthRoutes() {
  const router = express.Router();

  // Live: the process answers. Ready: it can also reach the database.
  router.get("/live", (req, res) => res.json({ status: "ok" }));
  router.get("/ready", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? "ok" : "database unavailable" });
  });

  return router;
}

function userRoutes(config) {
  const router = express.Router();
  const auth = requireAuth(config);
  const loginLimiter = rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in a minute." },
  });

  router.post("/signup", loginLimiter, validate(schemas.signup), async (req, res) => {
    const { name, email, password } = req.body;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      const user = await User.create({ name, email, passwordHash });
      res.status(201).json({ user: user.toPublic() });
    } catch (error) {
      if (error.code !== DUPLICATE_KEY) throw error;
      res.status(409).json({ error: "This email is already registered." });
    }
  });

  router.post("/login", loginLimiter, validate(schemas.login), async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+passwordHash");
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !matches) {
      return res.status(401).json({ error: "Wrong email or password." });
    }
    res.json({ token: createToken(user, config), user: user.toPublic() });
  });

  router.get("/profile", auth, async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: "Please log in." });
    res.json({ user: user.toPublic() });
  });

  router.post(
    "/update-password",
    loginLimiter,
    auth,
    validate(schemas.updatePassword),
    async (req, res) => {
      const user = await User.findById(req.userId).select("+passwordHash");
      if (!user) return res.status(401).json({ error: "Please log in." });
      if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
        return res.status(403).json({ error: "Current password is wrong." });
      }
      user.passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
      await user.save();
      res.status(204).end();
    }
  );

  return router;
}

module.exports = { healthRoutes, userRoutes };
