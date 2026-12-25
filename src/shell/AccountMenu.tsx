import { Text, View, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { parse } from "../app/routes";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { Button } from "../ui/Button";
import { useGlass } from "../ui/Glass";
import { GlassIconButton, SOLID_RADIUS, focusRing, glassPress, glassSide, toolbarHover, toolbarSurface } from "../ui/GlassButton";
import { lucide } from "../ui/Icons";
import { LiquidGlass } from "../ui/LiquidGlass";
import { DropdownMenu, MenuDivider, MenuEntry } from "../ui/Popups";
import * as design from "../ui/Design";
import { Caption, RowLabel } from "../ui/Text";
import { run } from "./Commands";

const ALPHANUMERIC = /[\p{L}\p{N}]/u;
const PERSON = '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>';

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
    <If when={props.initial !== ""} else={<GlassIconButton svg={lucide(PERSON)} name={props.label} onPress={() => {}} />}>
      {() => <InitialTrigger label={props.label} initial={props.initial} />}
    </If>
  );
}

function InitialTrigger(props: { label: string; initial: string }): JSX.Element {
  const glass = useGlass();
  const side = () => glassSide();
  return (
    <Button
      variant="ghost"
      name={props.label}
      class="items-center justify-center"
      style={[{ width: side(), height: side(), minHeight: side(), paddingHorizontal: 0 }, toolbarSurface(glass()), { borderRadius: glass() ? side() / 2 : SOLID_RADIUS }]}
      hoverStyle={toolbarHover(glass())}
      activeStyle={glassPress()}
      focusVisibleStyle={focusRing()}
    >
      <LiquidGlass inBar radius={side() / 2} />
      <View class="items-center justify-center" style={{ width: design.height.compact, height: design.height.compact, borderRadius: design.height.compact / 2, backgroundColor: token("primary") }}>
        <Text style={{ fontSize: design.font.caption, fontWeight: design.weight.semibold, color: token("primary-foreground") }}>
          {props.initial}
        </Text>
      </View>
    </Button>
  );
}

function ShellMenu(props: { label: string; initial: string; children: JSX.Element }): JSX.Element {
  return (
    <DropdownMenu triggerLabel={props.label} align="end" trigger={<AccountTrigger label={props.label} initial={props.initial} />}>
      {props.children}
    </DropdownMenu>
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
      <View class="px-2 py-2">
        <RowLabel style={{ color: token("popover-foreground") }}>{props.name}</RowLabel>
        <Caption>{props.email}</Caption>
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
