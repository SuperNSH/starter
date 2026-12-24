import { Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { BOLD, ITALIC, REDO, REFRESH, svgUri, UNDO } from "../../../ui/Icons";
import { TextField } from "../../../ui/Field";
import { SelectField, choice } from "../../../ui/Select";
import { ToggleControl, ToolbarBar, ToolbarDivider, ToolbarGroupOf } from "../../../ui/Tabs";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import * as design from "../../../ui/Design";

type ToolbarLog =
  | "gallery.toolbar.log.ready"
  | "gallery.toolbar.log.new"
  | "gallery.toolbar.log.saved"
  | "gallery.toolbar.log.undid"
  | "gallery.toolbar.log.redid"
  | "gallery.toolbar.log.refreshed";

export function ToolbarSection(): JSX.Element {
  const bold = signal(false);
  const italic = signal(false);
  const font = signal<string | null>("inter");
  const market = signal<string | null>("all");
  const search = signal("");
  const log = signal<ToolbarLog>("gallery.toolbar.log.ready");
  const did = (what: ToolbarLog) => () => log.set(what);
  return (
    <Section title={sectionTitle("Toolbar")}>
      <View class="flex-col gap-3">
        <View class="rounded-(--radius-card) border border-border bg-card p-1">
          <ToolbarBar>
            <ToolbarGroupOf>
              <Button variant="ghost" size="small" name="New" onPress={did("gallery.toolbar.log.new")}>
                {t("gallery.toolbar.new")}
              </Button>
              <Button variant="ghost" size="small" name="Save" onPress={did("gallery.toolbar.log.saved")}>
                {t("gallery.toolbar.save")}
              </Button>
            </ToolbarGroupOf>
            <ToolbarDivider />
            <ToolbarGroupOf>
              <IconSvgButton svg={UNDO} name="Undo" onPress={did("gallery.toolbar.log.undid")} />
              <IconSvgButton svg={REDO} name="Redo" onPress={did("gallery.toolbar.log.redid")} />
            </ToolbarGroupOf>
            <ToolbarDivider />
            <ToolbarGroupOf>
              <ToggleControl pressed={bold} accessibilityLabel="Bold" onChange={(next: boolean) => bold.set(next)}>
                <Image src={svgUri(BOLD)} style={{ width: design.showcase.icon.regular, height: design.showcase.icon.regular, tintColor: token("foreground") }} />
              </ToggleControl>
              <ToggleControl pressed={italic} accessibilityLabel="Italic" onChange={(next: boolean) => italic.set(next)}>
                <Image src={svgUri(ITALIC)} style={{ width: design.showcase.icon.regular, height: design.showcase.icon.regular, tintColor: token("foreground") }} />
              </ToggleControl>
            </ToolbarGroupOf>
          </ToolbarBar>
        </View>
        <View class="flex-row flex-wrap items-center gap-2 rounded-(--radius-card) border border-border bg-card p-1">
          <View style={{ minWidth: design.showcase.controlColumn }}>
            <SelectField
              name="Font"
              items={[choice("inter", "Inter"), choice("sf", "SF Pro"), choice("georgia", "Georgia")]}
              value={font}
              onChange={(next: string | null) => font.set(next)}
              placeholder={t("gallery.toolbar.font")}
            />
          </View>
          <View style={{ minWidth: design.showcase.controlColumn }}>
            <SelectField
              name="Market"
              items={[
                choice("all", t("gallery.toolbar.market.all")),
                choice("us", t("gallery.toolbar.market.us")),
                choice("hk", t("gallery.toolbar.market.hk")),
              ]}
              value={market}
              onChange={(next: string | null) => market.set(next)}
              placeholder={t("gallery.toolbar.market")}
            />
          </View>
          <View class="flex-1" style={{ minWidth: design.showcase.controlColumn }}>
            <TextField
              value={search()}
              onChange={(next: string) => search.set(next)}
              placeholder={t("gallery.toolbar.search")}
              testID="toolbar-search"
            />
          </View>
          <IconSvgButton svg={REFRESH} name="Refresh" onPress={did("gallery.toolbar.log.refreshed")} />
        </View>
        <Muted>{toolbarLine(log(), bold(), italic(), font() ?? "", market() ?? "", search())}</Muted>
      </View>
    </Section>
  );
}

function toolbarLine(
  what: ToolbarLog,
  bold: boolean,
  italic: boolean,
  font: string,
  market: string,
  query: string,
): string {
  const parts = [t(what)];
  if (bold) parts.push(t("gallery.toolbar.bold"));
  if (italic) parts.push(t("gallery.toolbar.italic"));
  parts.push(t("gallery.toolbar.log.font", { font }));
  parts.push(t("gallery.toolbar.log.market", { market }));
  if (query !== "") parts.push(t("gallery.toolbar.log.search", { query }));
  return parts.join(" · ");
}
