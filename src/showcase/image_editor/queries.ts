import { Clipboard, Picker } from "nsh";
import { FileDialog } from "nsh/desktop";
import { writeFile } from "fs/promises";

export interface Photo {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export async function pickPhoto(maxDimension: number): Promise<Photo | null> {
  const picked = await Picker.pickImages({ multiple: false, limit: 1, maxDimension });
  const first = picked[0];
  if (first === undefined) return null;
  return { name: first.file.name, type: first.file.type, bytes: new Uint8Array(await first.file.arrayBuffer()) };
}

export function chooseExportPath(title: string): Promise<string | null> {
  return FileDialog.saveFile({ fileName: "edited.png", title });
}

export async function writePng(path: string, bytes: Uint8Array): Promise<void> {
  await writeFile(path, bytes);
}

export function copyText(text: string): Promise<unknown> {
  return Clipboard.writeText(text);
}
