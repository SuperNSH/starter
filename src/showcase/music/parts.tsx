import { Canvas, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { GlassIconButton } from "../../ui/GlassButton";
import { lucide } from "../../ui/Icons";
import { Card, Section } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { paintCover } from "./covers";
import type { AlbumId } from "./model";
import * as design from "../../ui/Design";

export const PLAY = lucide('<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>');
export const PAUSE = lucide('<rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/>');
export const PREV = lucide('<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>');
export const NEXT = lucide('<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>');
export const SHUFFLE = lucide('<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-7.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>');
export const REPEAT = lucide('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>');
export const REPEAT_ONE = lucide('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>');
export const VOLUME = lucide('<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>');
export const MUTED = lucide('<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>');
export const GRIP = lucide('<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>');
export const UP = lucide('<path d="m18 15-6-6-6 6"/>');
export const DOWN = lucide('<path d="m6 9 6 6 6-6"/>');
export const QUEUE_ADD = lucide('<path d="M16 12H3"/><path d="M16 6H3"/><path d="M10 18H3"/><path d="M21 6v10a2 2 0 0 1-2 2h-5"/><path d="m16 16-2 2 2 2"/>');
export const PLAY_NEXT = lucide('<path d="M21 12H11"/><path d="M21 18H11"/><path d="M21 6H11"/><path d="m3 4 4 4-4 4"/>');
export const PLAYLIST_ADD = lucide('<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>');

export { CLOSE, HEART, HEART_FILLED } from "../../ui/Icons";

export function Cover(props: { album: AlbumId; size: () => number; label?: string }): JSX.Element {
  return (
    <View style={{ width: props.size(), height: props.size(), borderRadius: design.radius.control, overflow: "hidden" }}>
      <Canvas
        accessibilityLabel={props.label}
        style={{ width: props.size(), height: props.size() }}
        draw={(cx, size) => paintCover(cx, size.width, props.album)}
      />
    </View>
  );
}

export interface GlyphButtonProps {
  glyph: () => string;
  name: () => string;
  active?: () => boolean;
  disabled?: () => boolean;
  onPress: () => void;
}

export function GlyphButton(props: GlyphButtonProps): JSX.Element {
  return (
    <GlassIconButton
      size="small"
      svg={props.glyph()}
      name={props.name()}
      disabled={props.disabled ? props.disabled() : false}
      onPress={() => props.onPress()}
      selected={props.active?.()}
    />
  );
}

export interface PlayButtonProps {
  playing: () => boolean;
  disabled: () => boolean;
  onPress: () => void;
}

export function PlayButton(props: PlayButtonProps): JSX.Element {
  return <GlassIconButton prominent svg={props.playing() ? PAUSE : PLAY} name={props.playing() ? "Pause" : "Play"} disabled={props.disabled()} onPress={() => props.onPress()} />;
}

export interface PanelProps {
  title: () => string;
  children: JSX.Element;
}

export function Panel(props: PanelProps): JSX.Element {
  return (
    <Section title={props.title()}>
      <Card style={{ gap: design.space.xs, padding: design.space.sm }}>{props.children}</Card>
    </Section>
  );
}

export function contextLabel(name: string): string {
  return name === "Playlist" ? t("music.playlist") : name;
}

export interface StatusProps {
  testID: string;
  content: () => string;
}

export function Status(props: StatusProps): JSX.Element {
  return (
    <View testID={props.testID}>
      <Muted>{props.content()}</Muted>
    </View>
  );
}
