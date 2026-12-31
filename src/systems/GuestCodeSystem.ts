import {
  ALL_COMPANIONS,
  ALL_HATS,
  ALL_SNACKS,
  ALL_SPECIES,
  type CompanionId,
  type HatId,
  type SnackId,
  type SpeciesId,
  type TouristGuestPayload,
} from "../models/GameTypes";

export const MAX_GUEST_NAME_LEN = 16;
export const MAX_GUEST_PHRASE_LEN = 48;
export const MAX_GUEST_CODE_LEN = 320;

interface CompactGuestWire {
  n: string;
  s: string;
  h: string;
  c: string | null;
  k: string;
  p: string;
}

/** Strips control characters, HTML angle brackets, and trims to max length. */
export function sanitizeGuestText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(b64u: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64u)) return null;
  const padLen = (4 - (b64u.length % 4)) % 4;
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Encodes a Tourist Neighbor payload into a compact, URL-safe Base64URL string.
 */
export function encodeGuestCode(payload: TouristGuestPayload): string {
  const safeSpecies = ALL_SPECIES.includes(payload.species) ? payload.species : ALL_SPECIES[0];
  const safeHat = ALL_HATS.includes(payload.hat) ? payload.hat : "none";
  const safeComp =
    payload.companion && ALL_COMPANIONS.includes(payload.companion) ? payload.companion : null;
  const safeSnack = ALL_SNACKS.includes(payload.snack) ? payload.snack : ALL_SNACKS[0];

  const wire: CompactGuestWire = {
    n: sanitizeGuestText(payload.name, MAX_GUEST_NAME_LEN, "Guest"),
    s: safeSpecies,
    h: safeHat,
    c: safeComp,
    k: safeSnack,
    p: sanitizeGuestText(payload.phrase, MAX_GUEST_PHRASE_LEN, "What a cozy tower!"),
  };

  const json = JSON.stringify(wire);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes).slice(0, MAX_GUEST_CODE_LEN);
}

/**
 * Accepts either a raw Base64URL code OR a full URL containing `?guest=<payload>`.
 * Strictly validates enum IDs and length caps; returns `null` on malformed input.
 */
export function decodeGuestCode(rawInput: string): TouristGuestPayload | null {
  if (typeof rawInput !== "string") return null;
  let token = rawInput.trim();
  if (!token) return null;

  // Extract ?guest=... if a full share URL was pasted
  if (token.includes("guest=")) {
    try {
      const parsedUrl = new URL(
        token.startsWith("http://") || token.startsWith("https://")
          ? token
          : `https://example.local/${token.startsWith("?") ? token : `?${token}`}`,
      );
      const param = parsedUrl.searchParams.get("guest");
      if (!param) return null;
      token = param.trim();
    } catch {
      const m = token.match(/[?&]guest=([A-Za-z0-9\-_]+)/);
      if (!m) return null;
      token = m[1];
    }
  }

  if (token.length < 8 || token.length > MAX_GUEST_CODE_LEN) return null;
  const bytes = base64UrlToBytes(token);
  if (!bytes || bytes.length > 512) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const wire = parsed as Partial<CompactGuestWire>;

  // Strictly require valid species enum
  if (typeof wire.s !== "string" || !ALL_SPECIES.includes(wire.s as SpeciesId)) {
    return null;
  }
  const species = wire.s as SpeciesId;

  const hat: HatId =
    typeof wire.h === "string" && ALL_HATS.includes(wire.h as HatId)
      ? (wire.h as HatId)
      : "none";

  const companion: CompanionId | null =
    typeof wire.c === "string" && ALL_COMPANIONS.includes(wire.c as CompanionId)
      ? (wire.c as CompanionId)
      : null;

  const snack: SnackId =
    typeof wire.k === "string" && ALL_SNACKS.includes(wire.k as SnackId)
      ? (wire.k as SnackId)
      : ALL_SNACKS[0];

  return {
    name: sanitizeGuestText(wire.n, MAX_GUEST_NAME_LEN, "Guest"),
    species,
    hat,
    companion,
    snack,
    phrase: sanitizeGuestText(wire.p, MAX_GUEST_PHRASE_LEN, "What a cozy tower!"),
  };
}

/** Builds a shareable `?guest=<payload>` URL for the current deployment origin/path. */
export function buildGuestShareUrl(payload: TouristGuestPayload): string {
  const code = encodeGuestCode(payload);
  if (typeof window === "undefined") {
    return `?guest=${code}`;
  }
  return `${window.location.origin}${window.location.pathname}?guest=${code}`;
}

/**
 * Reads `?guest=` from the current URL on boot, validates it, and strips the query param
 * with `history.replaceState` so refreshing doesn't spawn duplicate tourists.
 */
export function consumeGuestFromUrl(): TouristGuestPayload | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  const raw = url.searchParams.get("guest");
  if (!raw) return null;

  const decoded = decodeGuestCode(raw);
  url.searchParams.delete("guest");
  const cleanSearch = url.searchParams.toString();
  const nextUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${url.hash}`;
  window.history.replaceState({}, "", nextUrl);
  return decoded;
}
