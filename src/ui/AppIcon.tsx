import { Image, View, token, type JSX } from "nsh";
import { svgUri } from "./Icons";
import { withAlpha } from "./Tokens";

export type AppIconTone = "general" | "appearance" | "themes" | "language" | "privacy" | "updates";

function tileBackground(tone: AppIconTone): string {
  switch (tone) {
    case "general":
      return `linear-gradient(180deg, ${token("icon-general-hi")}, ${token("icon-general-lo")})`;
    case "appearance":
      return `linear-gradient(180deg, ${token("icon-appearance-hi")}, ${token("icon-appearance-lo")})`;
    case "themes":
      return `conic-gradient(from 200deg, ${token("chart-1")}, ${token("chart-5")}, ${token("chart-4")}, ${token("chart-3")}, ${token("chart-2")}, ${token("chart-1")})`;
    case "language":
      return `linear-gradient(180deg, ${token("icon-language-hi")}, ${token("icon-language-lo")})`;
    case "privacy":
      return `linear-gradient(180deg, ${token("icon-privacy-hi")}, ${token("icon-privacy-lo")})`;
    case "updates":
      return `linear-gradient(180deg, ${token("icon-updates-hi")}, ${token("icon-updates-lo")})`;
  }
}

function glyphColor(tone: AppIconTone): string {
  return tone === "general" ? token("icon-silver-glyph") : token("icon-glyph");
}

function AppearanceMiniWindow(): JSX.Element {
  return (
    <View class="w-full h-full flex-col" style={{ padding: 3, gap: 2 }}>
      <View class="flex-row" style={{ gap: 1.5, paddingLeft: 1 }}>
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: token("destructive") }} />
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: token("warning") }} />
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: token("success") }} />
      </View>
      <View class="flex-1 flex-row" style={{ gap: 2 }}>
        <View
          class="flex-1"
          style={{ borderRadius: 2, borderWidth: 1, borderColor: withAlpha(token("icon-glyph"), 0.32) }}
        />
        <View
          class="flex-1"
          style={{ borderRadius: 2, borderWidth: 1, borderColor: withAlpha(token("icon-glyph"), 0.32) }}
        />
      </View>
    </View>
  );
}

export interface AppIconProps {
  tone: AppIconTone;
  svg: string;
  size?: number;
}

export function AppIcon(props: AppIconProps): JSX.Element {
  const size = () => props.size ?? 20;
  const radius = () => Math.round(size() * 0.25);
  const glyphSize = () => Math.round(size() * 0.6);
  return (
    <View
      class="items-center justify-center overflow-hidden"
      style={{
        width: size(),
        height: size(),
        borderRadius: radius(),
        backgroundImage: tileBackground(props.tone),
      }}
    >
      <If
        when={props.tone === "appearance"}
        else={<Image src={svgUri(props.svg)} style={{ width: glyphSize(), height: glyphSize(), tintColor: glyphColor(props.tone) }} />}
      >
        {() => <AppearanceMiniWindow />}
      </If>
    </View>
  );
}
