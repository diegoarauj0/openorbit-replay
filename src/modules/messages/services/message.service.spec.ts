import { PeerService } from "../../peers/services/peer.service.js";
import { InterfacePeer } from "../../peers/types/peer.type.js";
import { InvalidPeerException } from "../../../shared/exceptions/invalidPeer.exception.js";
import { RecipientNotConnectedException } from "../../../shared/exceptions/recipientNotConnected.exception.js";
import { DeliveryFailedException } from "../../../shared/exceptions/deliveryFailed.exception.js";
import { MESSAGE_CONSTANT } from "../message.constant.js";
import { MessageService } from "./message.service.js";
import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { vi } from "vitest";
import WebSocket from "ws";

describe("MessageService", () => {
  const peerServiceMock = {
    findPeerByClient: vi.fn<PeerService["findPeerByClient"]>(),
    findAuthenticatedPeerByPublicKey: vi.fn<PeerService["findAuthenticatedPeerByPublicKey"]>(),
    send: vi.fn<PeerService["send"]>(),
  };

  const websocketMock = {} as WebSocket;
  const requestId = "request-123";
  const to = Buffer.from("recipient-public-key");
  const content = Buffer.from("encrypted-content");

  let messageService: MessageService;

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "debug").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
    Logger.overrideLogger(false);

    const module = await Test.createTestingModule({
      providers: [MessageService, { provide: PeerService, useValue: peerServiceMock }],
    }).compile();

    module.useLogger(false);
    messageService = module.get<MessageService>(MessageService);

    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve lançar INVALID_PEER quando o remetente não existir", () => {
    peerServiceMock.findPeerByClient.mockReturnValue(null);

    expect(() => messageService.send({ to, content, requestId }, websocketMock)).toThrow(
      expect.objectContaining({
        error: {
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
        },
      }),
    );

    expect(peerServiceMock.findAuthenticatedPeerByPublicKey).not.toHaveBeenCalled();
    expect(peerServiceMock.send).not.toHaveBeenCalled();
  });

  it("deve lançar RECIPIENT_NOT_CONNECTED quando o destinatário não estiver conectado", () => {
    const sender = { id: "sender-id", publicKey: Buffer.from("sender-public-key") } as unknown as InterfacePeer;

    peerServiceMock.findPeerByClient.mockReturnValue(sender);
    peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(null);

    expect(() => messageService.send({ to, content, requestId }, websocketMock)).toThrow(
      expect.objectContaining({
        error: {
          type: RecipientNotConnectedException.type,
          message: RecipientNotConnectedException.message,
        },
      }),
    );

    expect(peerServiceMock.send).not.toHaveBeenCalled();
  });

  it("deve entregar a mensagem ao destinatário e confirmar ao remetente", () => {
    const sender = { id: "sender-id", publicKey: Buffer.from("sender-public-key") } as unknown as InterfacePeer;
    const recipient = { id: "recipient-id" } as unknown as InterfacePeer;

    peerServiceMock.findPeerByClient.mockReturnValue(sender);
    peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(recipient);

    messageService.send({ to, content, requestId }, websocketMock);

    expect(peerServiceMock.send).toHaveBeenNthCalledWith(1, recipient, MESSAGE_CONSTANT.SEND_RECEIVE, {
      requestId,
      from: sender.publicKey,
      content,
    });

    expect(peerServiceMock.send).toHaveBeenNthCalledWith(2, sender, MESSAGE_CONSTANT.SEND_DELIVERED, {
      requestId,
      to,
    });
  });

  it("deve lançar DELIVERY_FAILED quando o envio ao destinatário falhar", () => {
    const sender = { id: "sender-id", publicKey: Buffer.from("sender-public-key") } as unknown as InterfacePeer;
    const recipient = { id: "recipient-id" } as unknown as InterfacePeer;
    const error = new Error("socket closed");

    peerServiceMock.findPeerByClient.mockReturnValue(sender);
    peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(recipient);
    peerServiceMock.send.mockImplementationOnce(() => {
      throw error;
    });

    expect(() => messageService.send({ to, content, requestId }, websocketMock)).toThrow(
      expect.objectContaining({
        error: {
          type: DeliveryFailedException.type,
          message: DeliveryFailedException.message,
        },
      }),
    );

    expect(peerServiceMock.send).toHaveBeenCalledTimes(1);
    expect(peerServiceMock.send).toHaveBeenCalledWith(recipient, MESSAGE_CONSTANT.SEND_RECEIVE, {
      requestId,
      from: sender.publicKey,
      content,
    });
  });
});
