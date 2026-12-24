import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../src/ui/Button";
import { confirmDestructive, DialogCard } from "../src/ui/Dialog";
import { ShellRoot } from "../src/ui/Glass";
import { CheckableMenuEntry, ContextMenuOf, DropdownMenu, HoverCardOf, MenuEntry, PopoverOf, TooltipOf } from "../src/ui/Popups";
import { SheetOf } from "../src/ui/Sheet";
import { notify, ToastHost } from "../src/ui/Toast";

function App(): JSX.Element {
  const glass = signal(true);
  const dialog = signal(false);
  const escapeCloses = signal(true);
  const cancelNote = signal("");
  const confirmed = signal("none");
  const sideSheet = signal(false);
  const bottomSheet = signal(false);
  const popoverNote = signal("popover idle");
  const picked = signal("none");
  const snap = signal(false);
  const copied = signal(false);
  const hint = signal(false);
  return (
    <ShellRoot material={() => (glass() ? "glass" : "solid")} testID="shell-root" class="flex-1 gap-3 p-4">
      <Button testID="open-dialog" name="Open dialog" onPress={() => dialog.set(true)}>Open dialog</Button>
      <Button testID="toggle-escape" name="Escape closes" onPress={() => escapeCloses.set(!escapeCloses())}>Escape closes</Button>
      <Text testID="cancel-note">{cancelNote()}</Text>
      <DialogCard
        testID="dialog"
        backdropTestID="dialog-scrim"
        closeOnEscape={escapeCloses()}
        open={dialog}
        title="Delete the draft?"
        onCancel={() => {
          if (escapeCloses()) dialog.set(false);
          else cancelNote.set("Escape ignored (close_on_escape is off)");
        }}
        body={<Text>Delete the draft?</Text>}
        actions={<Button name="Cancel" onPress={() => dialog.set(false)}>Cancel</Button>}
      />
      <Button
        testID="delete-draft"
        name="Delete draft"
        onPress={() => confirmDestructive("Delete the draft?", "This can't be undone.", "Delete draft", (ok) => confirmed.set(ok ? "yes" : "no"))}
      >
        Delete draft
      </Button>
      <Text testID="confirmed">{`confirmed ${confirmed()}`}</Text>
      <Button testID="open-side" name="Side sheet" onPress={() => sideSheet.set(true)}>Side sheet</Button>
      <SheetOf open={sideSheet} side="right">
        <Text>Sheet content</Text>
      </SheetOf>
      <Button testID="open-bottom" name="Bottom sheet" onPress={() => bottomSheet.set(true)}>Bottom sheet</Button>
      <SheetOf open={bottomSheet} side="bottom">
        <Text>Bottom sheet content</Text>
      </SheetOf>
      <PopoverOf
        trigger={<Button testID="pop-trigger" name="Popover" onPress={() => {}}>Popover</Button>}
        onOpenChange={(open) => popoverNote.set(open ? "popover open" : "popover closed")}
      >
        <Text>Popover body</Text>
      </PopoverOf>
      <Text testID="pop-note">{popoverNote()}</Text>
      <View testID="outside" role="button" onPress={() => {}}>
        <Text>Outside</Text>
      </View>
      <DropdownMenu triggerLabel="Menu">
        <MenuEntry onSelect={() => picked.set("First")}>First</MenuEntry>
        <MenuEntry onSelect={() => picked.set("Second")}>Second</MenuEntry>
        <CheckableMenuEntry checked={snap} onChange={(v) => snap.set(v)}>Snap</CheckableMenuEntry>
      </DropdownMenu>
      <Text testID="picked">{`picked ${picked()}`}</Text>
      <Text testID="snap-note">{snap() ? "snap on" : "snap off"}</Text>
      <ContextMenuOf trigger={<View testID="file-card" class="h-12 rounded-md bg-card"><Text>File</Text></View>}>
        <MenuEntry onSelect={() => copied.set(true)}>Copy</MenuEntry>
      </ContextMenuOf>
      <Text testID="copied">{copied() ? "Copied" : "not copied"}</Text>
      <HoverCardOf trigger={<View testID="hover-trigger" class="h-10 rounded-md bg-card"><Text>Mira</Text></View>}>
        <Text>Hover card body</Text>
      </HoverCardOf>
      <Button testID="toggle-hint" name="Toggle hint" onPress={() => hint.set(!hint())}>Toggle hint</Button>
      <Text testID="hint-note">{hint() ? "Hint shown" : "Hint hidden"}</Text>
      <View testID="save-trigger" class="h-10 rounded-md bg-card" tooltip={<TooltipOf open={hint}>Saves the draft (⌘S)</TooltipOf>}>
        <Text>Save</Text>
      </View>
      <Button testID="queue" name="Queue" onPress={() => { notify("First"); notify("Second"); }}>Queue</Button>
      <ToastHost />
    </ShellRoot>
  );
}

mount(App);
