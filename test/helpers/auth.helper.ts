import { AUTH_CONSTANT } from "../../src/modules/auth/auth.constant.js";
import { fromHex, toHex } from "../../src/shared/utils/bytes.util.js";
import { suite } from "../../src/shared/suite.js";
import { request } from "./client.helper.js";

export async function authenticateClient(client: WebSocket, requestId = crypto.randomUUID()) {
  const { privateKey, publicKey: generatedPublicKey } = await suite.kem.generateKeyPair();

  const publicKeyHex = toHex(await suite.kem.serializePublicKey(generatedPublicKey));

  const challengeResponse = await request<{
    data: { requestId: string; data: string; enc: string };
    event: string;
  }>(client, AUTH_CONSTANT.AUTHENTICATE, {
    publicKey: publicKeyHex,
    requestId,
  });

  expect(challengeResponse.event).toBe(AUTH_CONSTANT.AUTHENTICATE_CHALLENGE);
  expect(challengeResponse.data.requestId).toBe(requestId);

  const recipientContext = await suite.createRecipientContext({
    enc: fromHex(challengeResponse.data.enc),
    recipientKey: privateKey,
  });

  const decrypted = await recipientContext.open(fromHex(challengeResponse.data.data));

  const verifyResponse = await request<{
    data: { requestId: string; accepted: boolean };
    event: string;
  }>(client, AUTH_CONSTANT.VERIFY, {
    decrypted: toHex(decrypted),
    requestId,
  });

  expect(verifyResponse.event).toBe(AUTH_CONSTANT.VERIFY_CONFIRMATION);
  expect(verifyResponse.data.accepted).toBe(true);

  return {
    publicKey: publicKeyHex,
    requestId,
  };
}

export async function authenticateChallenge(client: WebSocket, requestId = crypto.randomUUID()) {
  const { privateKey, publicKey: generatedPublicKey } = await suite.kem.generateKeyPair();

  const publicKeyHex = toHex(await suite.kem.serializePublicKey(generatedPublicKey));

  const challengeResponse = await request<{
    data: { requestId: string; data: string; enc: string };
    event: string;
  }>(client, AUTH_CONSTANT.AUTHENTICATE, {
    publicKey: publicKeyHex,
    requestId,
  });

  expect(challengeResponse.event).toBe(AUTH_CONSTANT.AUTHENTICATE_CHALLENGE);
  expect(challengeResponse.data.requestId).toBe(requestId);

  return {
    publicKey: publicKeyHex,
    requestId,
  };
}
