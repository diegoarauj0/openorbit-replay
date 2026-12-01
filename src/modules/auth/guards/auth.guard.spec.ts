import "reflect-metadata";
import { PeerStatusEnum, InterfacePeer } from "../../peers/types/peer.type.js";
import { IS_OPTIONAL_AUTH } from "../decorators/isOptionalAuth.decorator.js";
import { PeerService } from "../../peers/services/peer.service.js";
import { ExecutionContext, Logger } from "@nestjs/common";
import { AuthGuard } from "./auth.guard.js";
import { Reflector } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { vi } from "vitest";
import WebSocket from "ws";

describe("AuthGuard", () => {
  const peerServiceMock = {
    findPeerByClient: vi.fn<PeerService["findPeerByClient"]>(),
  };

  let authGuard: AuthGuard;
  let reflector: Reflector;

  const createExecutionContext = (handler: () => void, gateway: new () => unknown): ExecutionContext => {
    const client = {} as WebSocket;

    return {
      switchToWs: () => ({ getClient: () => client }),
      getHandler: () => handler,
      getClass: () => gateway,
    } as unknown as ExecutionContext;
  };

  const createPeer = (overrides: Partial<InterfacePeer> = {}): InterfacePeer => ({
    connectedAt: new Date(),
    id: crypto.randomUUID(),
    socket: {} as WebSocket,
    status: PeerStatusEnum.CONNECTED,
    ...overrides,
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "debug").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
    Logger.overrideLogger(false);

    const module = await Test.createTestingModule({
      providers: [AuthGuard, Reflector, { provide: PeerService, useValue: peerServiceMock }],
    }).compile();

    module.useLogger(false);

    authGuard = module.get<AuthGuard>(AuthGuard);
    reflector = module.get<Reflector>(Reflector);

    vi.resetAllMocks();

    peerServiceMock.findPeerByClient.mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Deve permitir acesso quando isOptionalAuth é true", () => {
    vi.spyOn(reflector, "getAllAndOverride").mockReturnValue(true);

    const context = createExecutionContext(function authenticate() {}, class AuthGateway {});

    expect(authGuard.canActivate(context)).toBe(true);
  });

  it("Deve permitir acesso quando a autenticação opcional está definida no handler", () => {
    const handler = function authenticate() {};
    const gateway = class AuthGateway {};

    Reflect.defineMetadata(IS_OPTIONAL_AUTH, true, handler);

    const context = createExecutionContext(handler, gateway);

    expect(authGuard.canActivate(context)).toBe(true);
  });

  it("Deve permitir acesso quando a autenticação opcional está definida na classe", () => {
    const handler = function authenticate() {};
    const gateway = class AuthGateway {};

    Reflect.defineMetadata(IS_OPTIONAL_AUTH, true, gateway);

    const context = createExecutionContext(handler, gateway);

    expect(authGuard.canActivate(context)).toBe(true);
  });

  it("Deve priorizar a configuração do handler sobre a classe", () => {
    const handler = function authenticate() {};
    const gateway = class AuthGateway {};

    Reflect.defineMetadata(IS_OPTIONAL_AUTH, true, handler);
    Reflect.defineMetadata(IS_OPTIONAL_AUTH, false, gateway);

    const getAllAndOverrideSpy = vi.spyOn(reflector, "getAllAndOverride");

    const context = createExecutionContext(handler, gateway);

    expect(authGuard.canActivate(context)).toBe(true);

    expect(getAllAndOverrideSpy).toHaveBeenCalledWith(IS_OPTIONAL_AUTH, [handler, gateway]);
  });

  it("Deve permitir acesso quando o peer está autenticado", () => {
    peerServiceMock.findPeerByClient.mockReturnValue(
      createPeer({ status: PeerStatusEnum.AUTHENTICATED }),
    );

    const context = createExecutionContext(function authenticate() {}, class AuthGateway {});

    expect(authGuard.canActivate(context)).toBe(true);
  });

  it("Deve rejeitar acesso quando o peer não existe", () => {
    peerServiceMock.findPeerByClient.mockReturnValue(null);

    const context = createExecutionContext(function authenticate() {}, class AuthGateway {});

    expect(authGuard.canActivate(context)).toBe(false);
  });

  it.each([PeerStatusEnum.CONNECTED, PeerStatusEnum.AUTHENTICATING])(
    "Deve rejeitar qualquer status que não for AUTHENTICATED",
    (status) => {
      peerServiceMock.findPeerByClient.mockReturnValue(createPeer({ status }));

      const context = createExecutionContext(function authenticate() {}, class AuthGateway {});

      expect(authGuard.canActivate(context)).toBe(false);
    },
  );

  it("Deve consultar o peer utilizando o WebSocket client do contexto", () => {
    peerServiceMock.findPeerByClient.mockReturnValue(
      createPeer({ status: PeerStatusEnum.AUTHENTICATED }),
    );

    const context = createExecutionContext(function authenticate() {}, class AuthGateway {});
    const client = context.switchToWs().getClient<WebSocket>();

    authGuard.canActivate(context);

    expect(peerServiceMock.findPeerByClient).toHaveBeenCalledWith(client);
  });

  it("Deve consultar os metadados utilizando o handler e a classe", () => {
    const handler = function authenticate() {};
    const gateway = class AuthGateway {};

    const getAllAndOverrideSpy = vi.spyOn(reflector, "getAllAndOverride");

    const context = createExecutionContext(handler, gateway);

    authGuard.canActivate(context);

    expect(getAllAndOverrideSpy).toHaveBeenCalledWith(IS_OPTIONAL_AUTH, [handler, gateway]);
  });

  it("Não deve consultar o peer quando a autenticação é opcional", () => {
    const handler = function authenticate() {};
    const gateway = class AuthGateway {};

    Reflect.defineMetadata(IS_OPTIONAL_AUTH, true, handler);

    const context = createExecutionContext(handler, gateway);

    expect(authGuard.canActivate(context)).toBe(true);

    expect(peerServiceMock.findPeerByClient).not.toHaveBeenCalled();
  });
});
