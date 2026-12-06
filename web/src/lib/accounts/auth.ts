import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { SITE_NAME, SITE_URL } from "@/data/site";
import { getBindings, type AppBindings, type D1Like } from "@/lib/cf/bindings";
import { emailConfigured, sendSignInCode } from "./email";
import { claimPendingGrantsByEmail, ensureWallet } from "./credits";

const dev = process.env.NODE_ENV === "development";

export type SignInMethod = "email" | "google" | "github";

export function signInMethods(): SignInMethod[] {
  const methods: SignInMethod[] = [];
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) methods.push("google");
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) methods.push("github");
  if (emailConfigured() || dev) methods.push("email");
  return methods;
}

export const authSecret = () =>
  process.env.BETTER_AUTH_SECRET ||
  (dev ? "a11ypdf-local-development-secret-not-for-production-32b" : undefined);

function allowedAuthHosts(): string[] {
  const hosts = new Set<string>(["localhost:*", "127.0.0.1:*", "*.workers.dev"]);
  try {
    hosts.add(new URL(SITE_URL).host);
  } catch {}
  for (const h of (process.env.ALLOWED_AUTH_HOSTS || "").split(",")) {
    const clean = h.trim();
    if (clean) hosts.add(clean);
  }
  return Array.from(hosts);
}

function createAuth(
  db: D1Like,
  secret: string,
  waitUntil?: (promise: Promise<unknown>) => void
) {
  return betterAuth({
    appName: SITE_NAME,
    secret,
    database: db,
    baseURL: {
      allowedHosts: allowedAuthHosts(),
      fallback: SITE_URL,
    },
    socialProviders: {
      ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
              prompt: "select_account" as const,
            },
          }
        : {}),
      ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
        ? {
            github: {
              clientId: process.env.GITHUB_CLIENT_ID,
              clientSecret: process.env.GITHUB_CLIENT_SECRET,
            },
          }
        : {}),
    },
    account: {
      accountLinking: { enabled: true, trustedProviders: ["google", "github", "email-otp"] },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 60,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    databaseHooks: {
      session: {
        create: {
          after: async (session) => {
            try {
              await ensureWallet(db, session.userId);
              const user = await db
                .prepare('SELECT email, emailVerified FROM "user" WHERE id = ?')
                .bind(session.userId)
                .first<{ email: string; emailVerified: number }>();
              if (user?.emailVerified) {
                await claimPendingGrantsByEmail(db, session.userId, user.email);
              }
            } catch (err) {
              console.error("[accounts] post-signin wallet/claim hook failed:", err);
            }
          },
        },
      },
    },
    rateLimit: {
      enabled: !dev,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/email-otp/send-verification-otp": { window: 60, max: 3 },
        "/sign-in/email-otp": { window: 60, max: 10 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
      ...(waitUntil
        ? {
            backgroundTasks: {
              handler: (promise: Promise<unknown>) => {
                try {
                  waitUntil(promise.catch(() => {}));
                } catch {}
              },
            },
          }
        : {}),
    },
    telemetry: { enabled: false },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: "hashed",
        sendVerificationOTP: ({ email, otp }) => sendSignInCode(email, otp),
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

export interface Accounts extends AppBindings {
  auth: Auth;
}

/**
 * Always instantiate per request on Cloudflare Workers — caching a Better Auth / Kysely
 * instance across requests leaks request-scoped D1 IoContext handles and triggers
 * "Cannot perform I/O on behalf of a different request" crashes on warm isolates.
 */
export async function getAccounts(): Promise<Accounts | null> {
  const bindings = await getBindings();
  const secret = bindings?.authSecret || authSecret();
  if (!bindings || !secret) return null;
  const auth = createAuth(bindings.db, secret, bindings.waitUntil);
  return { ...bindings, auth };
}
