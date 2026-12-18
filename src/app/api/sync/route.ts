import { auth } from "@/auth";
import { syncGitHubAccount } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { GitHubApiError } from "@/lib/github";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to sync your account." }, { status: 401 });
  }

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id, provider: "github" },
    select: { access_token: true },
  });
  if (!account?.access_token) {
    return NextResponse.json(
      { error: "GitHub access is unavailable. Reconnect your account and try again." },
      { status: 403 },
    );
  }

  try {
    const result = await syncGitHubAccount(session.user.id, account.access_token);
    return NextResponse.json(result);
  } catch (error) {
    const status = error instanceof GitHubApiError ? error.status : 502;
    const message =
      error instanceof Error ? error.message : "GitHub synchronization failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
