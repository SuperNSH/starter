export interface LogRecord {
  readonly severity: string;
  readonly body: string;
  readonly attributes: unknown;
  readonly atMs: number;
}

export function logsUrl(endpoint: string): string {
  return `${endpoint.replace(/\/+$/, "")}/v1/logs`;
}

function attributes(value: unknown): { key: string; value: { stringValue: string } }[] {
  const object: Readonly<Record<string, unknown>> =
    typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return Object.keys(object)
    .sort()
    .map((key) => {
      const text = object[key];
      return { key, value: { stringValue: typeof text === "string" ? text : JSON.stringify(text) } };
    });
}

export function encode(records: readonly LogRecord[], service: string, version: string): string {
  const logs = records.map((record) => ({
    timeUnixNano: String(Math.floor(Math.max(record.atMs, 0)) * 1_000_000),
    severityText: record.severity,
    severityNumber: record.severity === "ERROR" ? 17 : 9,
    body: { stringValue: record.body },
    attributes: attributes(record.attributes),
  }));
  return JSON.stringify({
    resourceLogs: [
      {
        resource: {
          attributes: [
            { key: "service.name", value: { stringValue: service } },
            { key: "service.version", value: { stringValue: version } },
          ],
        },
        scopeLogs: [{ scope: { name: service }, logRecords: logs }],
      },
    ],
  });
}
