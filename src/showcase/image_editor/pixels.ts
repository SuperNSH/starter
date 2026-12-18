import { Bitmap } from "starter-media";

export function hexBytes(css: string): Uint8Array {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(css.trim());
  if (m === null) return new Uint8Array([0, 0, 0, 255]);
  const hex = m[1];
  const alpha = m[2] ?? "ff";
  return new Uint8Array([
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
    parseInt(alpha, 16),
  ]);
}

export function copyOf(img: Bitmap): Bitmap {
  return img.crop(0, 0, img.width, img.height);
}

export function pngUrl(img: Bitmap): string {
  const bytes = img.png();
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return `data:image/png;base64,${btoa(binary)}`;
}

export function decodeImage(bytes: Uint8Array): Bitmap {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return Bitmap.decodeJpeg(bytes);
  return Bitmap.decodePng(bytes);
}
