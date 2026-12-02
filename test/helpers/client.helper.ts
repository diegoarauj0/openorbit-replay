export function receiveMessage(client: WebSocket, requestId: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent) => {
      const { data } = JSON.parse(event.data.toString());

      if (data.requestId === requestId) {
        clearTimeout(timeout);
        resolve(JSON.parse(event.data.toString()));
      }
    };

    const timeout = setTimeout(() => {
      client.removeEventListener("message", onMessage);
      reject(new Error("WebSocket response timeout."));
    }, 3000);

    client.addEventListener("message", onMessage);
  });
}

export function receiveAnyMessage<Response>(client: WebSocket): Promise<Response> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent) => {
      clearTimeout(timeout);
      client.removeEventListener("message", onMessage);
      resolve(JSON.parse(event.data.toString()));
    };

    const timeout = setTimeout(() => {
      client.removeEventListener("message", onMessage);
      reject(new Error("WebSocket response timeout."));
    }, 3000);

    client.addEventListener("message", onMessage);
  });
}

export async function request<Response>(client: WebSocket, event: string, data: unknown): Promise<Response> {
  const requestId = (data as any).requestId !== undefined ? (data as any).requestId : crypto.randomUUID();
  const response = receiveMessage(client, requestId);

  client.send(JSON.stringify({ event, data: { ...(data as any), requestId } }));

  return response as Response;
}

export async function requestWithoutRequestId<Response>(
  client: WebSocket,
  event: string,
  data: Record<string, unknown>,
): Promise<Response> {
  const response = receiveAnyMessage<Response>(client);

  client.send(JSON.stringify({ event, data }));

  return response;
}

export async function waitForConnection(client: WebSocket): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    client.addEventListener("open", () => resolve(), { once: true });
    client.addEventListener("error", reject, { once: true });
  });
}

export async function closeClient(client: WebSocket): Promise<void> {
  if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
    return;
  }

  await new Promise<void>((resolve) => {
    client.addEventListener("close", () => resolve(), { once: true });
    client.close();
  });
}
