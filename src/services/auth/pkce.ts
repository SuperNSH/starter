import { createHash, getRandomValues } from "crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export class SecretString {
  private value: string;

  constructor(value: string) {
    this.value = value;
  }

  expose(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  toString(): string {
    return "SecretString([redacted])";
  }
}

export function encode(bytes: Uint8Array): string {
  let out = "";
  for (let at = 0; at < bytes.length; at += 3) {
    const b0 = bytes[at];
    const b1 = at + 1 < bytes.length ? bytes[at + 1] : undefined;
    const b2 = at + 2 < bytes.length ? bytes[at + 2] : undefined;
    out += ALPHABET[b0 >> 2];
    out += ALPHABET[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "" : ALPHABET[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "" : ALPHABET[b2 & 63];
  }
  return out;
}

export function decode(text: string): number[] {
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of text) {
    const value = ALPHABET.indexOf(ch);
    if (value < 0) throw new Error("not base64url");
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 255);
      buffer &= (1 << bits) - 1;
    }
  }
  return out;
}

export function randomBytes(count = 32): Uint8Array {
  return getRandomValues(new Uint8Array(count));
}

export function sha256(text: string): Uint8Array {
  return new Uint8Array(createHash("sha256").update(text).digest());
}

export interface Pkce {
  readonly verifier: SecretString;
  readonly challenge: string;
}

export function pkceFromVerifier(verifier: string): Pkce {
  return { verifier: new SecretString(verifier), challenge: encode(sha256(verifier)) };
}

export function generatePkce(): Pkce {
  return pkceFromVerifier(encode(randomBytes()));
}

export function state(): SecretString {
  return new SecretString(encode(randomBytes()));
}
