import { mount, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { Native, System } from "starter-native";

function Scene() {
  const mac = Native.onMacOs();
  const ios = Native.onIos();
  const platform = System.platform();
  return (
    <View style={{ flex: 1, paddingTop: 40 }}>
      <Text testID="os">{`mac:${mac} ios:${ios} platform:${platform}`}</Text>
    </View>
  );
}

mount(() => <Window id="main">{Scene}</Window>);
