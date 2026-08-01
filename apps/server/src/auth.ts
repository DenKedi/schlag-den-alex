import { timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

const TOKEN_TTL_SECONDS = 12 * 60 * 60;

export class GamemasterAuth {
  constructor(private readonly password: string, private readonly secret: string) {}

  verifyPassword(candidate: string): boolean {
    const actual = Buffer.from(this.password);
    const supplied = Buffer.from(candidate);
    return actual.length === supplied.length && timingSafeEqual(actual, supplied);
  }

  issueToken(): { token: string; expiresInSeconds: number } {
    return {
      token: jwt.sign({ role: "gamemaster" }, this.secret, {
        algorithm: "HS256", expiresIn: TOKEN_TTL_SECONDS, issuer: "schlag-den-alex",
      }),
      expiresInSeconds: TOKEN_TTL_SECONDS,
    };
  }

  verifyToken(token: string | undefined): boolean {
    if (!token) return false;
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: ["HS256"], issuer: "schlag-den-alex" });
      return typeof payload === "object" && payload.role === "gamemaster";
    } catch { return false; }
  }
}
