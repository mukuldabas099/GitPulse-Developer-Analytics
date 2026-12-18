import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to generate insights." }, { status: 401 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI insights are not configured. Add OPENAI_API_KEY to enable them." },
      { status: 503 },
    );
  }

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 29);
  since.setUTCHours(0, 0, 0, 0);
  const [activity, repositories, sync] = await Promise.all([
    prisma.dailyActivity.findMany({
      where: { userId: session.user.id, date: { gte: since } },
      select: { date: true, contributionCount: true },
    }),
    prisma.repository.findMany({
      where: { userId: session.user.id },
      select: { language: true },
    }),
    prisma.syncState.findUnique({
      where: { userId: session.user.id },
      select: { totalCommits: true, totalPullRequests: true, totalIssues: true },
    }),
  ]);

  const languageCounts = repositories.reduce<Record<string, number>>(
    (counts, repository) => {
      if (repository.language) {
        counts[repository.language] = (counts[repository.language] ?? 0) + 1;
      }
      return counts;
    },
    {},
  );
  const facts = {
    activeDaysLast30: activity.filter((day) => day.contributionCount > 0).length,
    contributionsLast30: activity.reduce(
      (total, day) => total + day.contributionCount,
      0,
    ),
    strongestDayOfWeek: activity.reduce<Record<string, number>>((totals, day) => {
      const weekday = new Date(`${day.date.toISOString().slice(0, 10)}T00:00:00Z`)
        .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
      totals[weekday] = (totals[weekday] ?? 0) + day.contributionCount;
      return totals;
    }, {}),
    repositoryCount: repositories.length,
    languagesByRepositoryCount: languageCounts,
    contributionsLastYear: {
      commits: sync?.totalCommits ?? 0,
      pullRequests: sync?.totalPullRequests ?? 0,
      issues: sync?.totalIssues ?? 0,
    },
  };

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        max_tokens: 220,
        messages: [
          {
            role: "system",
            content:
              "Give concise, supportive developer analytics insights based only on the supplied aggregate GitHub activity. Do not invent causes, compare to other developers, or recommend unhealthy work habits. Return three short bullet points: a pattern, a strength, and one practical improvement. No personal identifiers.",
          },
          {
            role: "user",
            content: JSON.stringify(facts),
          },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `AI provider request failed (${response.status}). Try again later.` },
        { status: 502 },
      );
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const insights = result.choices?.[0]?.message?.content?.trim();
    if (!insights) {
      return NextResponse.json(
        { error: "The AI provider returned no insights. Please try again." },
        { status: 502 },
      );
    }
    return NextResponse.json({ insights });
  } catch (error) {
    console.error("OpenAI insights request failed", error);
    return NextResponse.json(
      { error: "Could not reach the AI provider. Please try again later." },
      { status: 502 },
    );
  }
}
