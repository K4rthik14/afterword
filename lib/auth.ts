import { betterAuth, type BetterAuthOptions } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { Resend } from "resend";
import { database } from "./database";

export function accountMode() {
  const {
    DATABASE_URL,
    BETTER_AUTH_SECRET,
    BETTER_AUTH_URL,
    RESEND_API_KEY,
    EMAIL_FROM,
    VERCEL,
  } = process.env;
  if (
    !VERCEL &&
    process.env.NODE_ENV !== "production" &&
    !DATABASE_URL &&
    !BETTER_AUTH_SECRET &&
    !BETTER_AUTH_URL &&
    !RESEND_API_KEY &&
    !EMAIL_FROM
  )
    return "local";
  if (
    !DATABASE_URL ||
    !BETTER_AUTH_SECRET ||
    BETTER_AUTH_SECRET.length < 32 ||
    !BETTER_AUTH_URL ||
    !RESEND_API_KEY ||
    !EMAIL_FROM
  )
    return "unavailable";
  try {
    const url = new URL(BETTER_AUTH_URL);
    if (
      url.origin !== BETTER_AUTH_URL ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          !VERCEL &&
          ["localhost", "127.0.0.1"].includes(url.hostname)
        ))
    )
      return "unavailable";
  } catch {
    return "unavailable";
  }
  return "account";
}

export function authOptions() {
  return {
    appName: "Afterword",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: database(),
    session: { expiresIn: 60 * 60 * 24 * 14, disableSessionRefresh: true },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
    advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
    plugins: [
      emailOTP({
        storeOTP: "hashed",
        allowedAttempts: 3,
        expiresIn: 300,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in")
            throw new Error("Unsupported verification type");
          const { error } = await new Resend(
            process.env.RESEND_API_KEY,
          ).emails.send({
            from: process.env.EMAIL_FROM!,
            to: email,
            subject: "Your Afterword sign-in code",
            text: `Your Afterword sign-in code is ${otp}. It expires in five minutes. If you didn’t request it, you can ignore this email.`,
          });
          if (error) throw new Error("Email delivery failed");
        },
      }),
    ],
  } satisfies BetterAuthOptions;
}

function createAuth() {
  return betterAuth(authOptions());
}
let instance: ReturnType<typeof createAuth> | undefined;
export function auth() {
  if (accountMode() !== "account")
    throw new Error("Accounts are not configured.");
  return (instance ??= createAuth());
}
export async function reader(headers: Headers) {
  const session = await auth().api.getSession({ headers });
  if (!session?.user.emailVerified) return null;
  return { id: session.user.id, email: session.user.email };
}
