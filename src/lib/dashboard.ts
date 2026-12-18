import { prisma } from "@/lib/prisma";

export type DashboardData = {
  profile: {
    login: string | null;
    name: string | null;
    avatarUrl: string | null;
    bio: string | null;
    company: string | null;
    location: string | null;
    blog: string | null;
    followers: number;
    following: number;
    publicRepos: number;
  };
  stats: {
    repositories: number;
    stars: number;
    followers: number;
    following: number;
    commits: number;
    pullRequests: number;
    issues: number;
  };
  repositories: Array<{
    id: string;
    name: string;
    fullName: string;
    description: string | null;
    htmlUrl: string;
    stars: number;
    forks: number;
    language: string | null;
    isPrivate: boolean;
    isFork: boolean;
    isArchived: boolean;
    updatedAt: string;
    pushedAt: string | null;
    topics: string[];
  }>;
  activity: Array<{ date: string; count: number }>;
  sync: {
    status: string;
    lastSyncedAt: string | null;
    errorMessage: string | null;
    rateLimitRemaining: number | null;
    rateLimitResetAt: string | null;
  };
};

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 364);
  since.setUTCHours(0, 0, 0, 0);

  const [user, repositories, activity, syncState] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        githubLogin: true,
        name: true,
        avatarUrl: true,
        bio: true,
        company: true,
        location: true,
        blog: true,
        followers: true,
        following: true,
        publicRepos: true,
      },
    }),
    prisma.repository.findMany({
      where: { userId },
      orderBy: [{ stars: "desc" }, { updatedAtGithub: "desc" }],
      select: {
        id: true,
        name: true,
        fullName: true,
        description: true,
        htmlUrl: true,
        stars: true,
        forks: true,
        language: true,
        isPrivate: true,
        isFork: true,
        isArchived: true,
        updatedAtGithub: true,
        pushedAt: true,
        topics: true,
      },
    }),
    prisma.dailyActivity.findMany({
      where: { userId, date: { gte: since } },
      orderBy: { date: "asc" },
      select: { date: true, contributionCount: true },
    }),
    prisma.syncState.findUnique({
      where: { userId },
      select: {
        status: true,
        lastSyncedAt: true,
        errorMessage: true,
        rateLimitRemaining: true,
        rateLimitResetAt: true,
        totalCommits: true,
        totalPullRequests: true,
        totalIssues: true,
      },
    }),
  ]);

  return {
    profile: {
      login: user?.githubLogin ?? null,
      name: user?.name ?? null,
      avatarUrl: user?.avatarUrl ?? null,
      bio: user?.bio ?? null,
      company: user?.company ?? null,
      location: user?.location ?? null,
      blog: user?.blog ?? null,
      followers: user?.followers ?? 0,
      following: user?.following ?? 0,
      publicRepos: user?.publicRepos ?? 0,
    },
    stats: {
      repositories: repositories.length,
      stars: repositories.reduce((sum, repository) => sum + repository.stars, 0),
      followers: user?.followers ?? 0,
      following: user?.following ?? 0,
      commits: syncState?.totalCommits ?? 0,
      pullRequests: syncState?.totalPullRequests ?? 0,
      issues: syncState?.totalIssues ?? 0,
    },
    repositories: repositories.map((repository) => ({
      id: repository.id,
      name: repository.name,
      fullName: repository.fullName,
      description: repository.description,
      htmlUrl: repository.htmlUrl,
      stars: repository.stars,
      forks: repository.forks,
      language: repository.language,
      isPrivate: repository.isPrivate,
      isFork: repository.isFork,
      isArchived: repository.isArchived,
      updatedAt: repository.updatedAtGithub.toISOString(),
      pushedAt: repository.pushedAt?.toISOString() ?? null,
      topics: repository.topics,
    })),
    activity: activity.map((day) => ({
      date: day.date.toISOString().slice(0, 10),
      count: day.contributionCount,
    })),
    sync: {
      status: syncState?.status ?? "idle",
      lastSyncedAt: syncState?.lastSyncedAt?.toISOString() ?? null,
      errorMessage: syncState?.errorMessage ?? null,
      rateLimitRemaining: syncState?.rateLimitRemaining ?? null,
      rateLimitResetAt: syncState?.rateLimitResetAt?.toISOString() ?? null,
    },
  };
}
