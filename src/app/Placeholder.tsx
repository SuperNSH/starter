import { Text, View } from "nsh";

export function Placeholder(props: { title: string; summary: string }) {
  return (
    <View class="flex-1 gap-2 p-4">
      <Text class="text-xl font-semibold text-foreground">{props.title}</Text>
      <Text class="text-sm text-muted-foreground">{props.summary}</Text>
    </View>
  );
}
