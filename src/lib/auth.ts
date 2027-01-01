import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "yft_session";

function getSecret() {
  return process.env.AUTH_SECRET || "yft-system-default-secret";
}

export function getAppPassword() {
  return process.env.APP_LOGIN_PASSWORD || "YY123";
}

export function createSessionToken(email?: string): string {
  const safeEmail = email ? Buffer.from(email).toString("base64url") : "";
  const payload = safeEmail
    ? `authenticated:${Date.now()}:${safeEmail}`
    : `authenticated:${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload.startsWith("authenticated:")) return false;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyPassword(input: string): boolean {
  const expected = getAppPassword();
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getSessionEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySessionToken(token) || !token) return null;
  const payload = token.split(".")[0] || "";
  const segments = payload.split(":");
  if (segments.length >= 3 && segments[2]) {
    try {
      return Buffer.from(segments[2], "base64url").toString("utf8");
    } catch {
      return null;
    }
  }
  return null;
}
