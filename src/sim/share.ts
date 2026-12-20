// A city packed for sharing on Toki: the save, squeezed with deflate and written as text. Toki takes at most
// 100 000 characters. A city opened from Toki becomes a copy in chill mode: build on it freely, but it never
// earns scores or achievements for the one who opened it.
import { City } from "./city";
import { deserialize, serialize } from "./save";

export const SHARE_PREFIX = "BT1:";
export const SHARE_LIMIT = 100000;

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function squeeze(text: string, how: "compress" | "decompress"): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = how === "compress" ? new TextEncoder().encode(text) : fromBase64(text);
  const stream = new Blob([bytes]).stream().pipeThrough(how === "compress" ? new CompressionStream("deflate-raw") : new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The city as text for Toki. */
export async function packCity(city: City): Promise<string> {
  const json = serialize(city);
  if (typeof CompressionStream === "undefined") return json;
  return SHARE_PREFIX + toBase64(await squeeze(json, "compress"));
}

/** Rebuilds a shared city as a copy to look at and build on. Throws when the text is not a city. */
export async function unpackCity(text: string, from = ""): Promise<City> {
  let json = text;
  if (text.startsWith(SHARE_PREFIX)) json = new TextDecoder().decode(await squeeze(text.slice(SHARE_PREFIX.length), "decompress"));
  const city = deserialize(json);
  city.mode = "chill";
  city.over = false;
  city.guide = -1;
  city.happening = null;
  city.count.copy = 1;
  if (from) city.from = from;
  return city;
}
