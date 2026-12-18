import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { client, get, send } from "../../services/http";
import { Muted } from "../../ui/Text";
import { LabAction, LabCard, Readout, StatusBadge } from "./parts";
import { labClient, labKey } from "./queries";
import { preview } from "./http";

const ENDPOINTS = [
  { label: "GET JSON", name: "Fetch JSON", url: "https://httpbin.org/json" },
  { label: "GET UUID", name: "Fetch a UUID", url: "https://httpbin.org/uuid" },
  { label: "GET 500", name: "Fetch a failing status", url: "https://httpbin.org/status/500" },
];

interface Fetched {
  status: number;
  bytes: number;
  preview: string;
}

async function fetchUrl(url: string): Promise<Fetched> {
  let response;
  try {
    response = await send(client(), get(url));
  } catch (error) {
    const failure = error as { code?: string; message?: string };
    throw new Error(`${failure.code ?? "error"}: ${failure.message ?? String(error)}`);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  const text = await response.text();
  return { status: response.status, bytes: response.body.length, preview: preview(text) };
}

export function HttpCard(): JSX.Element {
  const url = signal<string | null>(null);
  const http = useQuery(
    () => ({
      queryKey: labKey("http"),
      enabled: false,
      retry: false,
      queryFn: () => fetchUrl(url() ?? ENDPOINTS[0].url),
    }),
    labClient,
  );
  const status = () => (http.isFetching ? "loadingEmpty" : http.isError ? "failure" : http.data !== undefined ? "success" : "idle");
  const result = () => {
    if (http.isError) return t("query_lab.http.failed", { error: http.error?.message ?? "" });
    if (http.data !== undefined) return t("query_lab.http.answer", { status: http.data.status, bytes: http.data.bytes });
    return t("query_lab.http.not_fetched");
  };
  return (
    <LabCard testID="query_lab-http" title="query_lab.http.title" note="query_lab.http.note">
      <View class="flex-row items-center gap-2">
        <StatusBadge status={status()} />
        <Muted>{url() ?? ""}</Muted>
      </View>
      <Readout testID="query_lab-http-result" text={result()} />
      <Text testID="query_lab-http-body" class="font-mono text-xs text-muted-foreground">{http.data?.preview ?? ""}</Text>
      <View class="flex-row flex-wrap gap-2">
        {ENDPOINTS.map((endpoint) => (
          <LabAction
            name={endpoint.name}
            label={endpoint.label}
            disabled={http.isFetching}
            onPress={() => {
              url.set(endpoint.url);
              void http.refetch();
            }}
          />
        ))}
      </View>
    </LabCard>
  );
}
