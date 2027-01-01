import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ valid: boolean; email?: string; error?: string }> {
  const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "").trim();
  if (!apiKey) {
    return { valid: false, error: "Firebase API key is not configured." };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return { valid: false, error: "Invalid Firebase login token." };
    }

    const json = await res.json();
    const user = Array.isArray(json?.users) ? json.users[0] : null;
    if (!user?.localId) {
      return { valid: false, error: "Firebase user not found." };
    }

    return { valid: true, email: typeof user.email === "string" ? user.email : "" };
  } catch {
    return { valid: false, error: "Failed to verify Firebase login." };
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const idToken = typeof body?.idToken === "string" ? body.idToken.trim() : "";

    let sessionEmail = "";

    // 1. Firebase Auth Login (preferred when idToken is sent)
    if (idToken) {
      const check = await verifyFirebaseIdToken(idToken);
      if (!check.valid) {
        return NextResponse.json(
          { ok: false, message: check.error || "Firebase authentication failed." },
          { status: 401 }
        );
      }
      sessionEmail = check.email || "";
    } else {
      // 2. Local password fallback (used when Firebase env vars are not set yet)
      const password = typeof body?.password === "string" ? body.password : "";

      if (!password) {
        return NextResponse.json(
          { ok: false, message: "Please enter a password." },
          { status: 400 }
        );
      }

      if (!verifyPassword(password)) {
        return NextResponse.json(
          { ok: false, message: "Incorrect password. Please try again." },
          { status: 401 }
        );
      }
    }

    const token = createSessionToken(sessionEmail || undefined);
    const response = NextResponse.json({ ok: true, email: sessionEmail || null });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12, // 12 hours
    });

    return response;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid request." },
      { status: 400 }
    );
  }
}
