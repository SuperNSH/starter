import { Link } from "nsh/base";
import type { LinkProps } from "nsh/base";
import { split, Text } from "nsh";
import type { JSX } from "nsh";
import { focusRing } from "./Button";

export interface LinkOutProps extends LinkProps {
  href: string;
}

const LINK_OWN = ["children"] as const;

export function LinkOut(props: LinkOutProps): JSX.Element {
  const [own, rest] = split(props, LINK_OWN);
  return (
    <Link {...rest} class="cursor-pointer text-foreground underline transition-colors hover:opacity-80" focusVisibleStyle={focusRing()}>
      <Text class="text-sm text-foreground underline">{own.children}</Text>
    </Link>
  );
}
