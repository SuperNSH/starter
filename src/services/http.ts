import { AppError, appError } from "./error";

export interface HttpRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: Uint8Array;
  readonly cache?: "no-store";
}

export interface HttpResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly body: Uint8Array;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

export interface HttpService {
  send(request: HttpRequest): Promise<HttpResponse>;
}

export function get(url: string): HttpRequest {
  return { method: "GET", url, headers: {} };
}

export function post(url: string, body: Uint8Array | string): HttpRequest {
  return { method: "POST", url, headers: {}, body: typeof body === "string" ? new TextEncoder().encode(body) : body };
}

export function withHeader(request: HttpRequest, name: string, value: string): HttpRequest {
  return { ...request, headers: { ...request.headers, [name]: value } };
}

export function withCache(request: HttpRequest, cache: "no-store"): HttpRequest {
  return { ...request, cache };
}

export function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export async function send(client: HttpService, request: HttpRequest): Promise<HttpResponse> {
  try {
    return await client.send(request);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw (error as { code?: unknown })?.code === "ERR_ACCESS_DENIED"
      ? appError("network", "The request could not be made").withDetail(String(error))
      : networkFailure(error);
  }
}

function networkFailure(error: unknown): AppError {
  const message = error instanceof Error ? error.message : String(error);
  return appError("network", "The request could not be made").withDetail(message.replace(/^Network request failed: /, ""));
}

export class NshHttp implements HttpService {
  async send(request: HttpRequest): Promise<HttpResponse> {
    let response: Response;
    try {
      response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        cache: request.cache,
      });
    } catch (error) {
      throw networkFailure(error);
    }
    const body = new Uint8Array(await response.arrayBuffer());
    return {
      status: response.status,
      ok: response.ok,
      body,
      text: async () => new TextDecoder().decode(body),
      json: async () => JSON.parse(new TextDecoder().decode(body)) as unknown,
    };
  }
}

let processClient: HttpService | null = null;
const shared: HttpService = new NshHttp();

export function useClientForProcess(client: HttpService): void {
  processClient = client;
}

export function client(): HttpService {
  return processClient ?? shared;
}

export function response(status: number, body: string | Uint8Array): HttpResponse {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
  return {
    status,
    ok: status >= 200 && status < 300,
    body: bytes,
    text: async () => new TextDecoder().decode(bytes),
    json: async () => JSON.parse(new TextDecoder().decode(bytes)) as unknown,
  };
}
