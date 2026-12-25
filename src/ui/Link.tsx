import { Link } from "nsh/base";
import type { LinkProps } from "nsh/base";
import { split } from "nsh";
import type { JSX } from "nsh";
import { focusRing } from "./State";
import { Body } from "./Text";

export interface LinkOutProps extends LinkProps {
  href: string;
}

const LINK_OWN = ["children"] as const;

export function LinkOut(props: LinkOutProps): JSX.Element {
  const [own, rest] = split(props, LINK_OWN);
  return (
    <Link {...rest} class="cursor-pointer text-foreground underline transition-opacity hover:opacity-90 active:opacity-80" focusVisibleStyle={focusRing()}>
      <Body class="underline">{own.children}</Body>
    </Link>
  );
}
