import { Button } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { SwitchRow } from "../../ui/Controls";
import { TextField } from "../../ui/Field";
import { Caption, Muted } from "../../ui/Text";
import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { LiveSync } from "./live";
import type { Multiuser } from "./state";
import { peerTint } from "./labels";

function statusLine(sync: LiveSync, now: number): string {
  const st = sync.status;
  switch (st.tag) {
    case "off":
      return t("multiuser.live.off");
    case "offline":
      return t("multiuser.live.offline");
    case "connecting":
      return t("multiuser.live.connecting", { url: sync.url.trim() });
    case "joining":
      return t("multiuser.live.joining");
    case "connected": {
      const n = sync.remotes.length;
      if (n === 0) return t("multiuser.live.alone");
      return n === 1 ? t("multiuser.live.one") : t("multiuser.live.many", { n });
    }
    case "waiting":
      return t("multiuser.live.waiting", {
        secs: (Math.max(0, st.at - now) / 1000).toFixed(1),
        attempt: st.attempt,
        why: st.why,
      });
    case "refused":
      return t("multiuser.live.refused", { why: st.why });
  }
}

export function LivePanel(props: { state: Multiuser }): JSX.Element {
  const { session, sync, rev, changed } = props.state;
  const url = signal(sync.url);
  const name = signal(sync.name);
  const shown = signal(false);
  const wanted = computed(() => {
    rev();
    return session.link.wanted;
  });
  const status = computed(() => {
    rev();
    return statusLine(sync, session.now);
  });
  const counts = computed(() => {
    rev();
    return t("multiuser.live.counts", {
      queued: session.link.queue.length,
      sent: sync.sent,
      received: sync.received,
      replayed: sync.replayed,
    });
  });
  const roster = computed(() => {
    rev();
    return sync.remotes.map((r) => {
      const state = t(sync.active(r, session.now) ? "multiuser.peer.active" : "multiuser.peer.idle");
      const at = r.cursor
        ? t("multiuser.live.pointing", { x: Math.round(r.cursor[0]), y: Math.round(r.cursor[1]) })
        : "";
      return { id: r.peer.id, tint: r.peer.color, line: `${r.peer.name} · ${state}${at}` };
    });
  });
  const connect = (): void => {
    sync.url = url();
    sync.name = name().trim();
    session.link.wanted = true;
    sync.status = { tag: "off" };
    changed();
  };
  const disconnect = (): void => {
    session.link.wanted = false;
    changed();
  };
  return (
    <Section title={t("multiuser.live.title")}>
      <Card testID="mu-live">
        <SwitchRow
          label={t("multiuser.live.mode")}
          name="Live mode"
          checked={shown}
          onChange={(next: boolean) => {
            shown.set(next);
            if (!next) disconnect();
          }}
        />
        {shown() ? (
          <View class="flex-col gap-3">
            <View class="flex-row flex-wrap gap-2">
              <TextField
                placeholder={t("multiuser.live.url")}
                testID="mu-live-url"
                value={url()}
                onChange={(v: string) => url.set(v)}
                class="flex-1 min-w-[220px]"
              />
              <TextField
                placeholder={t("multiuser.live.name")}
                testID="mu-live-name"
                value={name()}
                onChange={(v: string) => name.set(v)}
                class="w-32"
              />
            </View>
            <View class="flex-row gap-2">
              <Button variant="primary" size="small" name="Connect to server" disabled={wanted()} onPress={connect}>
                {t("multiuser.live.connect")}
              </Button>
              <Button variant="outline" size="small" name="Disconnect from server" disabled={!wanted()} onPress={disconnect}>
                {t("multiuser.live.disconnect")}
              </Button>
            </View>
            <Muted testID="mu-live-status">{status()}</Muted>
            <Caption testID="mu-live-counts">{counts()}</Caption>
            <View class="flex-col gap-1">
              {roster().map((r) => (
                <View class="flex-row items-center gap-2">
                  <View class="size-3 rounded-full" style={{ backgroundColor: peerTint(r.tint) }} />
                  <Muted>{r.line}</Muted>
                </View>
              ))}
            </View>
            <Caption>{t("multiuser.live.note")}</Caption>
          </View>
        ) : null}
      </Card>
    </Section>
  );
}
