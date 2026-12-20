import { Image, Text, View, token, type JSX } from "nsh";
import { Menu } from "nsh/base";
import { t } from "nsh/i18n";
import { parse } from "../app/routes";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { Button } from "../ui/Button";
import { lucide, svgUri } from "../ui/Icons";
import { MenuDivider, MenuEntry, popupBackdrop, popupSurface } from "../ui/Popups";
import { run } from "./Commands";

const SIZE = 26;
const ALPHANUMERIC = /[\p{L}\p{N}]/u;
const PERSON = '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>';

export function initialOf(name: string): string {
  const first = [...name].find((c) => ALPHANUMERIC.test(c));
  return first === undefined ? "" : first.toUpperCase();
}

function openRoute(segments: string[]): void {
  const route = parse(segments);
  if (route !== null) nav.open(route);
}

function AccountTrigger(props: { label: string; initial: string }): JSX.Element {
  return (
    <Button
      variant="ghost"
      name={props.label}
      class="items-center justify-center"
      style={{ width: SIZE, height: SIZE, minHeight: SIZE, paddingHorizontal: 0, borderRadius: SIZE / 2, backgroundColor: token("muted") }}
      hoverStyle={{ backgroundColor: token("accent") }}
      focusVisibleStyle={{ outlineWidth: 2, outlineOffset: 2, outlineColor: token("ring") }}
    >
      <If
        when={props.initial !== ""}
        else={<Image src={svgUri(lucide(PERSON))} style={{ width: 14, height: 14, tintColor: token("muted-foreground") }} />}
      >
        {() => (
          <Text class="text-xs font-semibold" style={{ color: token("foreground") }}>
            {props.initial}
          </Text>
        )}
      </If>
    </Button>
  );
}

function ShellMenu(props: { label: string; initial: string; children: JSX.Element }): JSX.Element {
  return (
    <Menu
      offset={4}
      align="end"
      popupStyle={popupSurface()}
      backdropStyle={popupBackdrop()}
      trigger={<AccountTrigger label={props.label} initial={props.initial} />}
    >
      {props.children}
    </Menu>
  );
}

function SignedOut(): JSX.Element {
  return (
    <ShellMenu label={t("shell.account.label")} initial="">
      <MenuEntry onSelect={() => openRoute(["sign_in"])}>{t("shell.command.sign_in")}</MenuEntry>
    </ShellMenu>
  );
}

function SignedIn(props: { name: string; email: string }): JSX.Element {
  return (
    <ShellMenu label={props.name} initial={initialOf(props.name)}>
      <View class="px-2 py-1.5">
        <Text class="text-sm font-medium" style={{ color: token("popover-foreground") }}>
          {props.name}
        </Text>
        <Text class="text-xs" style={{ color: token("muted-foreground") }}>
          {props.email}
        </Text>
      </View>
      <MenuDivider />
      <MenuEntry onSelect={() => openRoute(["settings"])}>{t("shell.account.settings")}</MenuEntry>
      <MenuEntry onSelect={() => run("action:sign_out")}>{t("shell.command.sign_out")}</MenuEntry>
    </ShellMenu>
  );
}

export function AccountMenu(): JSX.Element {
  return (
    <View testID="account-menu">
      <If when={session.user()} else={<SignedOut />}>
        {(user) => <SignedIn name={user().displayName} email={user().email} />}
      </If>
    </View>
  );
}
