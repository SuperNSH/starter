import { Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { BOLD, ITALIC, REDO, REFRESH, svgUri, UNDO } from "../../../ui/Icons";
import { SearchField } from "../../../ui/Field";
import { SelectField, choice } from "../../../ui/Select";
import { ToggleControl, ToolbarBar, ToolbarDivider, ToolbarGroupOf } from "../../../ui/Tabs";
import { Section, Stage } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import { titleOf } from "./pickers_more";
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
  const font = signal<string | null>("onest");
  const market = signal<string | null>("all");
  const search = signal("");
  const log = signal<ToolbarLog>("gallery.toolbar.log.ready");
  const did = (what: ToolbarLog) => () => log.set(what);
  const fonts = [choice("onest", "Onest"), choice("sf", "SF Pro"), choice("georgia", "Georgia")];
  const markets = () => [
    choice("all", t("gallery.toolbar.market.all")),
    choice("us", t("gallery.toolbar.market.us")),
    choice("hk", t("gallery.toolbar.market.hk")),
  ];
  return (
    <Section title={sectionTitle("Toolbar")}>
      <View class="flex-col gap-3">
        <Stage class="p-1">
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
                <Image src={svgUri(BOLD)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("foreground") }} />
              </ToggleControl>
              <ToggleControl pressed={italic} accessibilityLabel="Italic" onChange={(next: boolean) => italic.set(next)}>
                <Image src={svgUri(ITALIC)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("foreground") }} />
              </ToggleControl>
            </ToolbarGroupOf>
          </ToolbarBar>
        </Stage>
        <Stage class="flex-row flex-wrap items-center gap-2 p-1">
          <View style={{ minWidth: design.layout.labelColumn }}>
            <SelectField
              name="Font"
              items={fonts}
              value={font}
              onChange={(next: string | null) => font.set(next)}
              placeholder={t("gallery.toolbar.font")}
            />
          </View>
          <View style={{ minWidth: design.layout.labelColumn }}>
            <SelectField
              name="Market"
              items={markets()}
              value={market}
              onChange={(next: string | null) => market.set(next)}
              placeholder={t("gallery.toolbar.market")}
            />
          </View>
          <View class="flex-1" style={{ minWidth: design.layout.labelColumn }}>
            <SearchField
              value={search()}
              onChange={(next) => search.set(next)}
              placeholder={t("gallery.toolbar.search")}
              testID="toolbar-search"
            />
          </View>
          <IconSvgButton svg={REFRESH} name="Refresh" onPress={did("gallery.toolbar.log.refreshed")} />
        </Stage>
        <Muted>{toolbarLine(log(), bold(), italic(), titleOf(fonts, font()), titleOf(markets(), market()), search())}</Muted>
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
  parts.push(market);
  if (query !== "") parts.push(t("gallery.toolbar.log.search", { query }));
  return parts.join(" · ");
}
