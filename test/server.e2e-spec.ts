import { ServerModule } from "../src/modules/server/server.module.js";
import { SERVER_CONSTANT } from "../src/modules/server/server.constant.js";
import { env } from "../src/config/env.js";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

describe("ServerController (e2e)", () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [ServerModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe("GET /server", () => {
    it("deve retornar as informações do servidor", async () => {
      const response = await request(app.getHttpServer()).get("/server").expect(200);

      expect(response.body).toEqual({
        version: env.server.version,
        protocol_version: SERVER_CONSTANT.PROTOCOL_VERSION,
        server_name: env.server.name,
        location: env.server.location,
      });
    });
  });
});
