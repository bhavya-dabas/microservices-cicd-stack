const { after, before, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const pino = require("pino");
const request = require("supertest");

const { createApp } = require("../src/app");
const { loadConfig } = require("../src/config");
const User = require("../src/user");

const env = { JWT_SECRET: "x".repeat(32), MONGO_URI: "mongodb://unused" };
const logger = pino({ level: "silent" });
const config = loadConfig(env);
const newApp = () => createApp(config, { logger });

describe("without a database", () => {
  test("start-up fails when a setting is missing or the secret is short", () => {
    assert.throws(() => loadConfig({}), /JWT_SECRET, MONGO_URI/);
    assert.throws(() => loadConfig({ ...env, JWT_SECRET: "short" }), /32/);
  });

  test("the process is live but not ready", async () => {
    await request(newApp()).get("/api/health/live").expect(200);
    await request(newApp()).get("/api/health/ready").expect(503);
  });

  test("unknown routes and broken JSON get JSON errors", async () => {
    await request(newApp()).get("/api/nope").expect(404, { error: "Not found." });
    await request(newApp())
      .post("/api/user/login")
      .set("content-type", "application/json")
      .send("{")
      .expect(400, { error: "Bad request." });
  });

  test("sign-up rejects weak passwords and non-string input", async () => {
    const user = { name: "Asha", email: "asha@example.com" };
    for (const password of ["short1!", "nouppercase1!", { $ne: null }]) {
      await request(newApp())
        .post("/api/user/signup")
        .send({ ...user, password })
        .expect(422);
    }
  });

  test("profile rejects missing, forged and expired tokens", async () => {
    const expired = jwt.sign({}, config.jwtSecret, { subject: "1", expiresIn: -1 });
    const forged = jwt.sign({}, "y".repeat(32), { subject: "1" });
    for (const header of ["", "Bearer", `Bearer ${expired}`, `Bearer ${forged}`]) {
      await request(newApp())
        .get("/api/user/profile")
        .set("authorization", header)
        .expect(401);
    }
  });

  test("a database error gives a 500 without details, and the API survives", async (t) => {
    t.mock.method(User, "create", async () => {
      throw new Error("connection lost to mongo:27017");
    });
    const app = newApp();
    await request(app)
      .post("/api/user/signup")
      .send({ name: "Asha", email: "asha@example.com", password: "Str0ng!pass" })
      .expect(500, { error: "Something went wrong." });
    await request(app).get("/api/health/live").expect(200);
  });

  test("login is limited to 10 attempts a minute", async () => {
    const app = newApp();
    for (let i = 0; i < 10; i++) {
      await request(app).post("/api/user/login").send({}).expect(422);
    }
    await request(app).post("/api/user/login").send({}).expect(429);
  });
});

// These need a real MongoDB. CI provides one; locally, see the README.
describe("with a database", { skip: !process.env.TEST_MONGO_URI }, () => {
  const user = {
    name: "Asha",
    email: "a.rather.long.address@example.com",
    password: "Str0ng!pass",
  };

  before(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URI, {
      dbName: `test_${process.pid}`,
    });
    await mongoose.connection.syncIndexes();
  });
  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test("sign up, log in, read profile, change password", async () => {
    const api = request(newApp());
    await api.get("/api/health/ready").expect(200);

    const signup = await api.post("/api/user/signup").send(user).expect(201);
    assert.equal(signup.body.user.email, user.email);
    await api.post("/api/user/signup").send(user).expect(409);

    await api
      .post("/api/user/login")
      .send({ email: user.email, password: "Wr0ng!pass" })
      .expect(401);
    const login = await api
      .post("/api/user/login")
      .send({ email: user.email, password: user.password })
      .expect(200);
    const auth = { authorization: `Bearer ${login.body.token}` };

    const profile = await api.get("/api/user/profile").set(auth).expect(200);
    assert.deepEqual(Object.keys(profile.body.user).sort(), ["email", "id", "name"]);
    assert.ok(!JSON.stringify(jwt.decode(login.body.token)).includes("ash"));

    const newPassword = "N3w!password";
    await api
      .post("/api/user/update-password")
      .set(auth)
      .send({ currentPassword: "Wr0ng!pass", newPassword })
      .expect(403);
    await api
      .post("/api/user/update-password")
      .set(auth)
      .send({ currentPassword: user.password, newPassword })
      .expect(204);
    await api
      .post("/api/user/login")
      .send({ email: user.email, password: newPassword })
      .expect(200);
  });
});
