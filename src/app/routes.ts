export type Route = string;

export const HOME = "";
export const SCHEME = "nsh-starter://";

const ID_PREFIXES: readonly string[] = ["items", "data/item", "gallery", "gallery/shared"];

const STATIC_ROUTES: ReadonlySet<string> = new Set([
  "items",
  "sign_in",
  "settings",
  "settings/themes",
  "diagnostics",
  "gallery",
  "native_vs_app",
  "forms",
  "data",
  "data/devtools",
  "lists",
  "canvas",
  "motion",
  "overlays",
  "platform",
  "platform/device",
  "remote_screen",
  "infinite_canvas",
  "multiuser",
  "shaders",
  "image_editor",
  "analytics",
  "music",
  "audio",
  "ai_chat",
  "tutorial",
  "errors",
  "query_lab",
  "system",
  "floating",
]);

const THEME_PREFIX = "settings/theme/";
const CUSTOM_ID = /^[A-Za-z0-9_-]+$/;

export function themeId(route: Route): string | null {
  if (!route.startsWith(THEME_PREFIX)) return null;
  const rest = route.slice(THEME_PREFIX.length);
  return CUSTOM_ID.test(rest) ? rest : null;
}

function idText(text: string): string | null {
  return /^\d+$/.test(text) ? text.replace(/^0+(?=\d)/, "") : null;
}

export function id(route: Route): number | null {
  const slash = route.lastIndexOf("/");
  if (slash < 0 || !ID_PREFIXES.includes(route.slice(0, slash))) return null;
  const digits = idText(route.slice(slash + 1));
  return digits === null ? null : Number(digits);
}

export function parent(route: Route): Route | null {
  if (themeId(route) !== null) return "settings/themes";
  if (route === "settings/themes") return "settings";
  if (id(route) === null) return null;
  const prefix = route.slice(0, route.lastIndexOf("/"));
  const slash = prefix.lastIndexOf("/");
  return slash < 0 ? prefix : prefix.slice(0, slash);
}

export function parse(segments: readonly string[]): Route | null {
  if (segments.length === 0) return HOME;
  const last = segments[segments.length - 1];
  const digits = idText(last);
  if (digits !== null) {
    const prefix = segments.slice(0, -1).join("/");
    if (ID_PREFIXES.includes(prefix)) return `${prefix}/${digits}`;
  }
  const path = segments.join("/");
  if (themeId(path) !== null) return path;
  return STATIC_ROUTES.has(path) ? path : null;
}

export function fromUrl(url: string): Route | null {
  return url.startsWith(SCHEME) ? parse(url.slice(SCHEME.length).split("/")) : null;
}
