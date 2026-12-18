import { client, type HttpService } from "../http";

let processHttp: HttpService | null = null;

export function useHttpForProcess(service: HttpService): void {
  processHttp = service;
}

export function httpClient(): HttpService {
  return processHttp ?? client();
}
