import type { PuzzleDifficulty } from "./types";

export type DailyChallengePayload = {
  version: 1;
  date: string;
  challenger: string;
  targetScore: number;
  targetTimeTaken: number;
  difficulty: PuzzleDifficulty;
};

const SHARE_SECRET =
  (globalThis as typeof globalThis & { __BLUESTOCK_SHARE_SECRET__?: string }).__BLUESTOCK_SHARE_SECRET__ ??
  "bluestock-local-share";

const encodeBase64Url = (value: string): string => {
  return btoa(encodeURIComponent(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const decodeBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return decodeURIComponent(atob(`${normalized}${padding}`));
};

const getCrypto = async () => {
  const module = await import("crypto-js");
  return module.default ?? module;
};

export const buildDailyChallengeLink = async (payload: DailyChallengePayload): Promise<string> => {
  const crypto = await getCrypto();
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = crypto.HmacSHA256(encodedPayload, SHARE_SECRET).toString(crypto.enc.Hex).slice(0, 16);
  const url = new URL(window.location.href);
  url.searchParams.set("challenge", encodedPayload);
  url.searchParams.set("sig", signature);
  return url.toString();
};

export const parseDailyChallengeLink = async (search: string): Promise<DailyChallengePayload | null> => {
  const params = new URLSearchParams(search);
  const encodedPayload = params.get("challenge");
  const signature = params.get("sig");

  if (!encodedPayload || !signature) {
    return null;
  }

  try {
    const crypto = await getCrypto();
    const expectedSignature = crypto.HmacSHA256(encodedPayload, SHARE_SECRET).toString(crypto.enc.Hex).slice(0, 16);
    if (expectedSignature !== signature) {
      return null;
    }

    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as DailyChallengePayload;
    if (
      payload.version !== 1 ||
      typeof payload.date !== "string" ||
      typeof payload.challenger !== "string" ||
      typeof payload.targetScore !== "number" ||
      typeof payload.targetTimeTaken !== "number" ||
      typeof payload.difficulty !== "number"
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
};
