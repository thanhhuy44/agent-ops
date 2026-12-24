import { createHash, randomBytes } from "node:crypto";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface InviteToken {
  token: string;
  tokenHash: string;
}

export const hashInviteToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const createInviteToken = (): InviteToken => {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
};

export const buildInviteUrl = (token: string): string => {
  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  return `${baseUrl.replace(/\/$/, "")}/join/${token}`;
};
