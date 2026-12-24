import { Image, Text, View, token, type JSX } from "nsh";
import { Menu } from "nsh/base";
import { t } from "nsh/i18n";
import { parse } from "../app/routes";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { Button } from "../ui/Button";
import { useGlass } from "../ui/Glass";
import { focusRing, glassSide, toolbarHover, toolbarSurface } from "../ui/GlassButton";
import { lucide, svgUri } from "../ui/Icons";
import { LiquidGlass, MenuGlass } from "../ui/LiquidGlass";
import { MenuDivider, MenuEntry, menuSurfaceProps } from "../ui/Popups";
import * as design from "../ui/Design";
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
  const glass = useGlass();
  const side = () => glassSide();
  return (
    <Button
      variant="ghost"
      name={props.label}
      class="items-center justify-center"
      style={[{ width: side(), height: side(), minHeight: side(), paddingHorizontal: 0, borderRadius: side() / 2 }, toolbarSurface(glass())]}
      hoverStyle={toolbarHover(glass())}
      focusVisibleStyle={focusRing()}
    >
      <LiquidGlass radius={side() / 2} />
      <If
        when={props.initial !== ""}
        else={<Image src={svgUri(lucide(PERSON))} style={{ width: design.account.icon, height: design.account.icon, tintColor: token("foreground") }} />}
      >
        {() => (
          <View class="items-center justify-center" style={{ width: design.account.avatar, height: design.account.avatar, borderRadius: design.account.avatar / 2, backgroundColor: token("primary") }}>
            <Text class="text-xs font-semibold" style={{ color: token("primary-foreground") }}>
              {props.initial}
            </Text>
          </View>
        )}
      </If>
    </Button>
  );
}

function ShellMenu(props: { label: string; initial: string; children: JSX.Element }): JSX.Element {
  return (
    <Menu
      offset={design.space.popup.menu}
      align="end"
      {...menuSurfaceProps()}
      trigger={<AccountTrigger label={props.label} initial={props.initial} />}
    >
      <MenuGlass>{props.children}</MenuGlass>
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
