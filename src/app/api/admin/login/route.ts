import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, issueSession, passwordMatches } from "@/lib/auth";
import { handle, errorJson, readJson } from "@/lib/http";
import { authLocked, clientIp, recordAuthFailure } from "@/lib/rate-limit";
import { LoginSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const ip = clientIp(req.headers);
    if (await authLocked(ip)) return errorJson(429, "Too many attempts. Wait a few minutes.");
    const { password } = LoginSchema.parse(await readJson(req));
    if (!passwordMatches(password)) {
      await recordAuthFailure(ip);
      return errorJson(401, "Wrong password");
    }
    const { token, maxAge } = await issueSession();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    });
    return res;
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
