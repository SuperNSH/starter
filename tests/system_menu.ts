import type { App } from "nsh/test";

export interface SystemChoice {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
}

export interface SystemMenu {
  view: string;
  label: string;
  disabled: boolean;
  sections: { label: string; items: SystemChoice[] }[];
}

const MENU_BUTTON = "nsh/menu-button";
const LAST_VIEW_ID = 10_000;

function hostedAt(app: App, view: string) {
  try {
    return app.nativeProps(view);
  } catch {
    return null;
  }
}

export function systemMenu(app: App, name: string): SystemMenu {
  for (let id = 1; id < LAST_VIEW_ID; id++) {
    const view = `view:${id}`;
    const hosted = hostedAt(app, view);
    if (hosted?.name !== MENU_BUTTON) continue;
    const props = hosted.props as { accessibilityLabel: string; disabled: boolean; items: SystemMenu["sections"] };
    if (props.accessibilityLabel.startsWith(`${name}, `)) return { view, label: props.accessibilityLabel, disabled: props.disabled, sections: props.items };
  }
  throw new Error(`no system menu is named ${name}`);
}

export async function chooseFromSystemMenu(app: App, name: string, title: string): Promise<void> {
  const menu = systemMenu(app, name);
  const choice = menu.sections.flatMap((section) => section.items).find((item) => item.label === title);
  if (choice === undefined) throw new Error(`${name} has no ${title}`);
  await app.nativeEvent(menu.view, "select", choice.id);
}
