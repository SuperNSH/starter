import { Avatar, AvatarGroup } from "nsh/base";
import type { AvatarGroupProps } from "nsh/base";
import { split, token } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import * as design from "./Design";

export interface AvatarImageProps {
  src: string | null;
  name: string;
  size: number;
  tint?: string;
  testID?: string;
}

function muted(fill: boolean): ViewStyle {
  return {
    width: "100%",
    height: "100%",
    borderRadius: design.radius.pill,
    backgroundColor: token("muted"),
    borderWidth: design.border.hairline,
    borderColor: token("border"),
    alignItems: "center",
    justifyContent: "center",
    ...(fill ? { objectFit: "cover" as const } : {}),
  };
}

export function AvatarImage(props: AvatarImageProps): JSX.Element {
  return (
    <Avatar
      src={props.src}
      name={props.name}
      testID={props.testID}
      style={{ width: props.size, height: props.size }}
      imageStyle={muted(true)}
      fallbackClass={props.tint === undefined ? "text-muted-foreground" : "text-foreground"}
      fallbackStyle={props.tint === undefined ? muted(false) : { ...muted(false), backgroundColor: props.tint, borderWidth: 0 }}
    />
  );
}

export interface AvatarGroupOfProps extends AvatarGroupProps {
  limit: number;
  size: number;
}

export function AvatarGroupOf(props: AvatarGroupOfProps): JSX.Element {
  const [own, rest] = split(props, ["limit", "size", "children"] as const);
  return (
    <AvatarGroup
      limit={own.limit}
      {...rest}
      class="flex-row items-center"
      overflowClass="text-muted-foreground"
      overflowStyle={{ ...muted(false), width: own.size, height: own.size }}
    >
      {own.children}
    </AvatarGroup>
  );
}

