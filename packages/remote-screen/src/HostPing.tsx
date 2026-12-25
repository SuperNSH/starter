import { View, host, signal } from "nsh";
import { Body, Button, Muted } from "./ui";

export function HostPing() {
  const available = host.available();
  const result = signal<string | null>(null);

  const ping = async () => {
    const started = Date.now();
    try {
      const answer = (await host.call("remote.ping", { at: started })) as { at: number };
      result.set(`Pong in ${Date.now() - answer.at} ms`);
    } catch (error) {
      const code = (error as { code?: string }).code;
      result.set(code ? `Ping failed: ${code}` : `Ping failed: ${String(error)}`);
    }
  };

  return (
    <View class="gap-2">
      <Muted>{available ? "Embedded in a host app" : "No host on this platform"}</Muted>
      <Button label="Ping host" variant="outline" onPress={() => void ping()} />
      <If when={result()}>{(line) => <Body>{line()}</Body>}</If>
    </View>
  );
}
