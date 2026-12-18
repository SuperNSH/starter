import { NavStack, createNavStack } from "nsh/base";
import type { JSX } from "nsh";
import { SettingsPage } from "./settings";
import { SignUpPage } from "./signup";

export type FormsRoute = "signUp" | "settings";

const MAX_PAGES = 2;

export function FormsPage(): JSX.Element {
  return <FormsRoot />;
}

/** `onExit` leaves the page from its root: the app's page stack pops it. */
export function FormsRoot(props: { onExit?: () => void } = {}): JSX.Element {
  const stack = createNavStack<FormsRoute>(["signUp"]);
  return (
    <NavStack state={stack} testID="forms-stack" class="flex-1">
      {(route) =>
        route === "signUp" ? (
          <SignUpPage
            onBack={() => props.onExit?.()}
            onOpenSettings={() => {
              if (stack.routes().length < MAX_PAGES) stack.push("settings");
            }}
          />
        ) : (
          <SettingsPage onBack={() => stack.pop()} />
        )
      }
    </NavStack>
  );
}
