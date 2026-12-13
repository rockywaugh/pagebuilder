import { createHash, randomBytes } from "node:crypto";
import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { hashPassword, sessionKey, writeSession } from "./auth";
import { firstNameOf } from "./checkout";
import { publicAppUrl } from "./config";
import { requireProject } from "./project";
import { clientKey, rateLimit } from "./rate-limit";
import { cleanText, isValidEmail, newId } from "./sanitize";
import { type OauthErrorCode } from "./oauth-errors";
import { findUserByEmail, findUserByOauth, listProjectsForOwner, saveProject, saveUser } from "./store";
import type { UserRecord } from "./types";

export type OauthProvider = "google" | "apple";

type OauthState = {
  p: OauthProvider;
  n: string;
  next: string;
  from: string;
  cv: string;
};

type OauthIdentity = {
  provider: OauthProvider;
  subject: string;
  email: string;
  firstName: string;
};

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const APPLE_JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

function isProvider(value: string): value is OauthProvider {
  return value === "google" || value === "apple";
}

function redirectUri() {
  return `${publicAppUrl()}/api/auth/oauth/callback`;
}

function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function appleConfig() {
  const clientId = process.env.APPLE_CLIENT_ID?.trim() || "";
  const teamId = process.env.APPLE_TEAM_ID?.trim() || "";
  const keyId = process.env.APPLE_KEY_ID?.trim() || "";
  const privateKey = (process.env.APPLE_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();
  if (!clientId || !teamId || !keyId || !privateKey) return null;
  const pem = privateKey.includes("BEGIN")
    ? privateKey
    : `-----BEGIN PRIVATE KEY-----\n${privateKey}\n-----END PRIVATE KEY-----`;
  return { clientId, teamId, keyId, pem };
}

export function oauthProviderConfigured(provider: OauthProvider) {
  return provider === "google" ? !!googleConfig() : !!appleConfig();
}

function safeAppPath(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const raw = value.trim();
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.startsWith("/\\") || raw.includes("://")) return fallback;
  const path = raw.split("?")[0]?.split("#")[0] || "";
  if (!path || path.startsWith("/api") || path.length > 180) return fallback;
  return path;
}

function errorPath(from: string) {
  return from === "/signup" ? "/signup" : "/login";
}

function redirectTo(path: string, query?: Record<string, string>) {
  const url = new URL(path, publicAppUrl());
  if (query) {
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

function oauthError(from: string, code: OauthErrorCode) {
  return redirectTo(errorPath(from), { oauth: code });
}

async function signState(state: OauthState) {
  return new SignJWT(state)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(sessionKey());
}

async function readState(token: string | null): Promise<OauthState | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey());
    const provider = String(payload.p || "");
    if (!isProvider(provider)) return null;
    if (typeof payload.n !== "string" || typeof payload.cv !== "string") return null;
    return {
      p: provider,
      n: payload.n,
      next: safeAppPath(typeof payload.next === "string" ? payload.next : "", "/account"),
      from: safeAppPath(typeof payload.from === "string" ? payload.from : "", "/login"),
      cv: payload.cv,
    };
  } catch {
    return null;
  }
}

async function appleClientSecret() {
  const config = appleConfig();
  if (!config) return null;
  const key = await importPKCS8(config.pem, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: config.keyId })
    .setIssuer(config.teamId)
    .setAudience("https://appleid.apple.com")
    .setSubject(config.clientId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

export async function startOAuth(request: Request, providerValue: string) {
  const limited = rateLimit(clientKey(request, "oauth"), 40);
  if (!limited.ok) return oauthError("/login", "failed");
  if (!isProvider(providerValue)) return oauthError("/login", "failed");
  const url = new URL(request.url);
  const next = safeAppPath(url.searchParams.get("next"), "/account");
  const from = safeAppPath(url.searchParams.get("from"), "/login");
  const nonce = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = await signState({ p: providerValue, n: nonce, next, from, cv: verifier });

  if (providerValue === "google") {
    const config = googleConfig();
    if (!config) return oauthError(from, "unconfigured");
    const dest = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    dest.searchParams.set("client_id", config.clientId);
    dest.searchParams.set("redirect_uri", redirectUri());
    dest.searchParams.set("response_type", "code");
    dest.searchParams.set("scope", "openid email profile");
    dest.searchParams.set("state", state);
    dest.searchParams.set("nonce", nonce);
    dest.searchParams.set("code_challenge", challenge);
    dest.searchParams.set("code_challenge_method", "S256");
    dest.searchParams.set("prompt", "select_account");
    return NextResponse.redirect(dest);
  }

  const config = appleConfig();
  if (!config) return oauthError(from, "unconfigured");
  const dest = new URL("https://appleid.apple.com/auth/authorize");
  dest.searchParams.set("client_id", config.clientId);
  dest.searchParams.set("redirect_uri", redirectUri());
  dest.searchParams.set("response_type", "code");
  dest.searchParams.set("response_mode", "form_post");
  dest.searchParams.set("scope", "name email");
  dest.searchParams.set("state", state);
  dest.searchParams.set("nonce", nonce);
  dest.searchParams.set("code_challenge", challenge);
  dest.searchParams.set("code_challenge_method", "S256");
  return NextResponse.redirect(dest);
}

function formValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function firstNameFromAppleUser(raw: string) {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as { name?: { firstName?: string } };
    return cleanText(parsed.name?.firstName || "", 80);
  } catch {
    return "";
  }
}

function emailVerified(value: unknown) {
  return value === true || value === "true";
}

async function identityFromGoogle(code: string, nonce: string, verifier: string): Promise<OauthIdentity | null> {
  const config = googleConfig();
  if (!config) return null;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) return null;
  const tokens = (await response.json()) as { id_token?: string };
  if (!tokens.id_token) return null;
  const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: config.clientId,
  });
  if (payload.nonce !== nonce) return null;
  if (typeof payload.sub !== "string" || !payload.sub) return null;
  const email = cleanText(String(payload.email || ""), 120).toLowerCase();
  if (!isValidEmail(email) || !emailVerified(payload.email_verified)) return null;
  return {
    provider: "google",
    subject: payload.sub,
    email,
    firstName: firstNameOf(typeof payload.given_name === "string" ? payload.given_name : "", email),
  };
}

async function identityFromApple(
  code: string,
  nonce: string,
  verifier: string,
  appleUser: string,
): Promise<OauthIdentity | null> {
  const config = appleConfig();
  const clientSecret = await appleClientSecret();
  if (!config || !clientSecret) return null;
  const response = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) return null;
  const tokens = (await response.json()) as { id_token?: string };
  if (!tokens.id_token) return null;
  const { payload } = await jwtVerify(tokens.id_token, APPLE_JWKS, {
    issuer: "https://appleid.apple.com",
    audience: config.clientId,
  });
  if (payload.nonce !== nonce) return null;
  if (typeof payload.sub !== "string" || !payload.sub) return null;
  const email = cleanText(String(payload.email || ""), 120).toLowerCase();
  return {
    provider: "apple",
    subject: payload.sub,
    email,
    firstName: firstNameOf(firstNameFromAppleUser(appleUser), email),
  };
}

async function attachIdentity(user: UserRecord, identity: OauthIdentity) {
  if (identity.provider === "google") user.oauthGoogleSub = identity.subject;
  else user.oauthAppleSub = identity.subject;
  user.oauthProvider = identity.provider;
  if (!user.firstName && identity.firstName) user.firstName = identity.firstName;
  await saveUser(user);
}

async function findOrCreateUser(identity: OauthIdentity) {
  const bySubject = await findUserByOauth(identity.provider, identity.subject);
  if (bySubject) {
    await attachIdentity(bySubject, identity);
    return bySubject;
  }

  if (identity.email) {
    const byEmail = await findUserByEmail(identity.email);
    if (byEmail) {
      await attachIdentity(byEmail, identity);
      return byEmail;
    }
  }

  if (!isValidEmail(identity.email)) return null;

  const user: UserRecord = {
    id: newId("usr"),
    email: identity.email,
    passwordHash: await hashPassword(randomBytes(24).toString("hex")),
    createdAt: new Date().toISOString(),
    membership: false,
    membershipUntil: null,
    firstName: identity.firstName,
    oauthProvider: identity.provider,
    oauthGoogleSub: identity.provider === "google" ? identity.subject : undefined,
    oauthAppleSub: identity.provider === "apple" ? identity.subject : undefined,
  };
  await saveUser(user);
  return user;
}

async function writeOauthSession(user: UserRecord) {
  const { project, session } = await requireProject();
  if (!project.ownerId) {
    project.ownerId = user.id;
    await saveProject(project);
  }
  const owned = await listProjectsForOwner(user.id);
  await writeSession({
    sub: user.id,
    guestId: session.guestId,
    projectId: owned[0]?.id || project.id,
    email: user.email,
  });
}

export async function finishOAuth(request: Request) {
  const url = new URL(request.url);
  let code = url.searchParams.get("code") || "";
  let stateToken = url.searchParams.get("state");
  let denied = url.searchParams.get("error") || "";
  let appleUser = "";

  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    if (form) {
      code = formValue(form, "code") || code;
      stateToken = formValue(form, "state") || stateToken;
      denied = formValue(form, "error") || denied;
      appleUser = formValue(form, "user");
    }
  }

  const state = await readState(stateToken);
  const from = state?.from || "/login";
  if (denied === "access_denied" || denied === "user_cancelled_authorize") {
    return oauthError(from, "denied");
  }
  if (!state || !code) return oauthError(from, "failed");

  try {
    const identity =
      state.p === "google"
        ? await identityFromGoogle(code, state.n, state.cv)
        : await identityFromApple(code, state.n, state.cv, appleUser);
    if (!identity) return oauthError(from, "failed");
    const user = await findOrCreateUser(identity);
    if (!user) return oauthError(from, "email");
    await writeOauthSession(user);
    return redirectTo(state.next);
  } catch {
    return oauthError(from, "failed");
  }
}
