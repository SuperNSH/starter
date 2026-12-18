import { expect, test } from "nsh/test";
import { eventOf, phaseName, transition } from "../../src/store/lifecycle";

test("the_lifecycle_machine_follows_the_engine_events", () => {
  expect(transition("starting", "becameActive")).toBe("active");
  expect(transition("active", "resignedActive")).toBe("inactive");
  expect(transition("inactive", "enteredBackground")).toBe("backgrounded");
  expect(transition("backgrounded", "becameActive")).toBe("active");
  expect(transition("starting", "enteredBackground")).toBe("backgrounded");
  expect(eventOf("background")).toBe("enteredBackground");
  expect(phaseName(transition("starting", "becameActive"))).toBe("Active");
});
