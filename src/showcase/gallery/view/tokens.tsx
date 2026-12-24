import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Body, Muted } from "../../../ui/Text";

export type Piece = { kind: "text"; text: string } | { kind: "token"; label: string };

export function pieces(input: string): Piece[] {
  const out: Piece[] = [];
  const pattern = /(@[A-Za-z][\w-]*|\$[A-Za-z][\w-]*|\[Image \d+\]|\/[A-Za-z][\w-]*)/g;
  let last = 0;
  for (const match of input.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ kind: "text", text: input.slice(last, at) });
    out.push({ kind: "token", label: match[0] });
    last = at + match[0].length;
  }
  if (last < input.length) out.push({ kind: "text", text: input.slice(last) });
  return out;
}

export function countTokens(input: string): number {
  return pieces(input).filter((piece) => piece.kind === "token").length;
}

export function TokensSection(): JSX.Element {
  const draft = signal("Ask @alice to review [Image 1] 🙂 ");
  const sent = signal<string | null>(null);
  return (
    <Section title={t("gallery.tokens.title")}>
      <View class="flex-col gap-3">
        <TextField
          value={draft()}
          onChange={(next: string) => draft.set(next)}
          placeholder={t("gallery.tokens.placeholder")}
          testID="token-composer"
        />
        <View class="flex-row flex-wrap items-center gap-1">
          {pieces(draft()).filter((piece) => piece.kind === "token" || piece.text.trim() !== "").map((piece) =>
            piece.kind === "token" ? (
              <View class="rounded-(--radius-chip) bg-muted px-1.5 py-0.5">
                <Body>{piece.label}</Body>
              </View>
            ) : (
              <Body>{piece.text.trim()}</Body>
            ),
          )}
        </View>
        <Muted>{t("gallery.tokens.references", { n: countTokens(draft()) })}</Muted>
        <View class="flex-row flex-wrap gap-2">
          <Button variant="outline" size="small" name="Insert command" onPress={() => draft.update((d) => d + "/commit-pr ")}>
            {t("gallery.tokens.insert")}
          </Button>
          <Button
            variant="primary"
            size="small"
            name="Send message"
            disabled={draft().trim() === ""}
            onPress={() => {
              sent.set(draft());
              draft.set("");
            }}
          >
            {t("gallery.tokens.send")}
          </Button>
        </View>
        <Muted>{sent() === null ? t("gallery.tokens.nothing_sent") : t("gallery.tokens.sent", { n: countTokens(sent()!), text: sent()! })}</Muted>
      </View>
    </Section>
  );
}
