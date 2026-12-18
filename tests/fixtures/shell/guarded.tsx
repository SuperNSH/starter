import { mount, Text, View } from "nsh";
import { PageBoundary } from "../../../src/shell/PageBoundary";

let renders = 0;

function Content() {
  renders += 1;
  if (renders === 1) throw new Error("the page read a missing field");
  return <Text>The page drew</Text>;
}

function Guarded() {
  return (
    <View class="flex-1">
      <PageBoundary>
        <Content />
      </PageBoundary>
    </View>
  );
}

mount(() => <Guarded />);
