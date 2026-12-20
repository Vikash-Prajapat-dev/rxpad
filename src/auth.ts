import { audit } from "@/lib/audit";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { isDemoPhone } from "@/lib/demo";
import { passwordFingerprint, verifyPassword } from "@/lib/password";
import { loginLimiter } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/schemas";

declare module "next-auth" {
  interface User {
    pv?: string;
  }
  interface Session {
    uid?: string;
    pv?: string;
  }
}

async function authorize(credentials: unknown) {
  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) return null;
  const { phone, password } = parsed.data;
  if (loginLimiter.isBlocked(phone)) {
    await audit(null, "auth.blocked", "user");
    return null;
  }

  const user = await prisma.user.findUnique({ where: { phone } });
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid || !user.active) {
    if (!isDemoPhone(phone)) loginLimiter.fail(phone);
    await audit(null, "auth.failed", "user", user?.id ?? null);
    return null;
  }
  loginLimiter.reset(phone);
  await audit(user.id, "auth.login", "user", user.id);
  return { id: user.id, name: user.name, pv: passwordFingerprint(user.passwordHash) };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Self-hosted: the clinic reaches the app by whatever address its PC has.
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [Credentials({ credentials: { phone: {}, password: {} }, authorize })],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.pv = user.pv;
      }
      return token;
    },
    session({ session, token }) {
      session.uid = token.uid as string | undefined;
      session.pv = token.pv as string | undefined;
      return session;
    },
  },
  logger: {
    error(error) {
      // A wrong password is expected; do not print a stack trace for it.
      if (error.name !== "CredentialsSignin") console.error(error);
    },
  },
});
