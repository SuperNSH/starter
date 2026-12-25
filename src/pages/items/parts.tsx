import { View } from "nsh";
import { SkeletonOf } from "../../ui/Layout";
import * as design from "../../ui/Design";

export function Skeletons(props: { count: number }) {
  return (
    <View testID="items-loading" class="flex-col gap-2">
      {Array.from({ length: props.count }, () => (
        <SkeletonOf height={design.height.rowTall} />
      ))}
    </View>
  );
}
