import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApplication } from "../src/app.js";
import { MemorySessionRepository } from "../src/repository.js";

const instances: ReturnType<typeof createApplication>[] = [];
const makeApp = () => {
  const instance = createApplication({
    clientOrigins: ["http://localhost:5173"],
    gamemasterPassword: "oxenstop",
    tokenSecret: "test-secret-that-is-long-enough",
    repository: new MemorySessionRepository(),
  });
  instances.push(instance);
  return instance.app;
};

afterEach(() => {
  for (const instance of instances.splice(0)) instance.io.close();
});

describe("HTTP API", () => {
  it("reports health", async () => {
    const response = await request(makeApp()).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });

  it("issues a token only for the configured password", async () => {
    const app = makeApp();
    expect((await request(app).post("/api/gamemaster/login").send({ password: "wrong" })).status).toBe(401);
    const response = await request(app).post("/api/gamemaster/login").send({ password: "oxenstop" });
    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.expiresInSeconds).toBe(43_200);
  });
});
