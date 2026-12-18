import { prisma } from "@/lib/prisma";

const API_BASE = "https://api.github.com";
const GRAPHQL_URL = "https://api.github.com/graphql";
const API_VERSION = "2022-11-28";

type GitHubProfile = {
  login: string;
  avatar_url: string;
  name: string | null;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  followers: number;
  following: number;
  public_repos: number;
};

type GitHubRepository = {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  private: boolean;
  fork: boolean;
  archived: boolean;
  topics?: string[];
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
};

type ContributionDay = {
  date: string;
  contributionCount: number;
};

type GitHubContributionResponse = {
  data?: {
    viewer: {
      login: string;
      contributionsCollection: {
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalIssueContributions: number;
        contributionCalendar: {
          weeks: Array<{ contributionDays: ContributionDay[] }>;
        };
      };
    };
    rateLimit: { remaining: number; resetAt: string };
  };
  errors?: Array<{ message: string }>;
};

export class GitHubApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly rateLimitRemaining: number | null,
    readonly rateLimitResetAt: Date | null,
  ) {
    super(message);
    this.name = "GitHubApiError";
  }
}

function requestHeaders(token: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": "GitPulse-Developer-Analytics",
  };
}

async function getGitHubJson<T>(
  url: string,
  token: string,
): Promise<{ data: T; response: Response }> {
  const response = await fetch(url, {
    headers: requestHeaders(token),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const remainingHeader = response.headers.get("x-ratelimit-remaining");
  const resetHeader = response.headers.get("x-ratelimit-reset");
  const remaining = remainingHeader ? Number(remainingHeader) : null;
  const resetAt = resetHeader
    ? new Date(Number(resetHeader) * 1000)
    : null;

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;
    const message =
      response.status === 401
        ? "GitHub authorization expired. Please reconnect your account."
        : response.status === 403 && remaining === 0
          ? `GitHub API rate limit reached. Try again after ${resetAt?.toLocaleTimeString() ?? "the reset time"}.`
          : body?.message ?? `GitHub API request failed (${response.status}).`;
    throw new GitHubApiError(message, response.status, remaining, resetAt);
  }

  return { data: (await response.json()) as T, response };
}

async function listRepositories(token: string) {
  const repositories: GitHubRepository[] = [];
  let latestResponse: Response | null = null;

  for (let page = 1; ; page += 1) {
    const { data, response } = await getGitHubJson<GitHubRepository[]>(
      `${API_BASE}/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator,organization_member`,
      token,
    );
    latestResponse = response;
    repositories.push(...data);
    if (data.length < 100) break;
  }

  return { repositories, response: latestResponse };
}

function getRateLimit(response: Response | null) {
  if (!response) return { remaining: null, resetAt: null };
  const remainingHeader = response.headers.get("x-ratelimit-remaining");
  const resetHeader = response.headers.get("x-ratelimit-reset");
  return {
    remaining: remainingHeader ? Number(remainingHeader) : null,
    resetAt: resetHeader ? new Date(Number(resetHeader) * 1000) : null,
  };
}

export async function syncGitHubAccount(userId: string, token: string) {
  await prisma.syncState.upsert({
    where: { userId },
    update: { status: "syncing", errorMessage: null },
    create: { userId, status: "syncing" },
  });

  try {
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - 364);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date();
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    const [profileResult, repositoryResult, contributionResult] =
      await Promise.all([
        getGitHubJson<GitHubProfile>(`${API_BASE}/user`, token),
        listRepositories(token),
        fetch(GRAPHQL_URL, {
          method: "POST",
          headers: {
            ...requestHeaders(token),
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(15_000),
          cache: "no-store",
          body: JSON.stringify({
            query: `
              query($from: DateTime!, $to: DateTime!) {
                viewer {
                  login
                  contributionsCollection(from: $from, to: $to) {
                    totalCommitContributions
                    totalPullRequestContributions
                    totalIssueContributions
                    contributionCalendar {
                      weeks {
                        contributionDays {
                          date
                          contributionCount
                        }
                      }
                    }
                  }
                }
                rateLimit { remaining resetAt }
              }
            `,
            variables: { from: fromIso, to: toIso },
          }),
        }).then(async (response) => {
          if (!response.ok) {
            const remainingHeader = response.headers.get(
              "x-ratelimit-remaining",
            );
            const resetHeader = response.headers.get("x-ratelimit-reset");
            const remaining = remainingHeader ? Number(remainingHeader) : null;
            const resetAt = resetHeader
              ? new Date(Number(resetHeader) * 1000)
              : null;
            throw new GitHubApiError(
              response.status === 403 && remaining === 0
                ? `GitHub API rate limit reached. Try again after ${resetAt?.toLocaleTimeString() ?? "the reset time"}.`
                : `GitHub GraphQL request failed (${response.status}).`,
              response.status,
              remaining,
              resetAt,
            );
          }
          return {
            data: (await response.json()) as GitHubContributionResponse,
            response,
          };
        }),
      ]);

    const contributionData = contributionResult.data.data;
    if (contributionResult.data.errors?.length || !contributionData) {
      throw new GitHubApiError(
        contributionResult.data.errors?.map((error) => error.message).join("; ") ??
          "GitHub did not return contribution data.",
        502,
        contributionData?.rateLimit.remaining ?? null,
        contributionData?.rateLimit.resetAt
          ? new Date(contributionData.rateLimit.resetAt)
          : null,
      );
    }

    const activity =
      contributionData.viewer.contributionsCollection.contributionCalendar.weeks.flatMap(
        (week) => week.contributionDays,
      );
    const rateLimit = getRateLimit(repositoryResult.response);

    await prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: userId },
        data: {
          githubLogin: profileResult.data.login,
          name: profileResult.data.name,
          avatarUrl: profileResult.data.avatar_url,
          bio: profileResult.data.bio,
          company: profileResult.data.company,
          location: profileResult.data.location,
          blog: profileResult.data.blog,
          followers: profileResult.data.followers,
          following: profileResult.data.following,
          publicRepos: profileResult.data.public_repos,
        },
      });

      const currentRepositories = await transaction.repository.findMany({
        where: { userId },
        select: {
          id: true,
          githubId: true,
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
          topics: true,
          createdAtGithub: true,
          updatedAtGithub: true,
          pushedAt: true,
        },
      });
      const currentByGithubId = new Map(
        currentRepositories.map((repository) => [repository.githubId, repository]),
      );
      const repositoryIds = repositoryResult.repositories.map(
        (repository) => repository.id,
      );
      const repositoriesToCreate = [];
      const repositoriesToUpdate = [];

      for (const repository of repositoryResult.repositories) {
        const values = {
          name: repository.name,
          fullName: repository.full_name,
          description: repository.description,
          htmlUrl: repository.html_url,
          stars: repository.stargazers_count,
          forks: repository.forks_count,
          language: repository.language,
          isPrivate: repository.private,
          isFork: repository.fork,
          isArchived: repository.archived,
          topics: repository.topics ?? [],
          createdAtGithub: new Date(repository.created_at),
          updatedAtGithub: new Date(repository.updated_at),
          pushedAt: repository.pushed_at
            ? new Date(repository.pushed_at)
            : null,
        };
        const existing = currentByGithubId.get(repository.id);

        if (!existing) {
          repositoriesToCreate.push({
            githubId: repository.id,
            userId,
            ...values,
          });
          continue;
        }

        const changed =
          existing.name !== values.name ||
          existing.fullName !== values.fullName ||
          existing.description !== values.description ||
          existing.htmlUrl !== values.htmlUrl ||
          existing.stars !== values.stars ||
          existing.forks !== values.forks ||
          existing.language !== values.language ||
          existing.isPrivate !== values.isPrivate ||
          existing.isFork !== values.isFork ||
          existing.isArchived !== values.isArchived ||
          JSON.stringify(existing.topics) !== JSON.stringify(values.topics) ||
          existing.createdAtGithub.getTime() !== values.createdAtGithub.getTime() ||
          existing.updatedAtGithub.getTime() !== values.updatedAtGithub.getTime() ||
          existing.pushedAt?.getTime() !== values.pushedAt?.getTime();

        if (changed) repositoriesToUpdate.push({ id: existing.id, values });
      }

      if (repositoriesToCreate.length > 0) {
        await transaction.repository.createMany({
          data: repositoriesToCreate,
        });
      }
      await Promise.all(
        repositoriesToUpdate.map(({ id, values }) =>
          transaction.repository.update({ where: { id }, data: values }),
        ),
      );
      await transaction.repository.deleteMany({
        where: {
          userId,
          ...(repositoryIds.length > 0
            ? { githubId: { notIn: repositoryIds } }
            : {}),
        },
      });

      const currentActivity = await transaction.dailyActivity.findMany({
        where: { userId },
        select: { id: true, date: true, contributionCount: true },
      });
      const currentActivityByDate = new Map(
        currentActivity.map((day) => [day.date.toISOString().slice(0, 10), day]),
      );
      const activityToCreate = [];
      const activityToUpdate = [];

      for (const day of activity) {
        const existing = currentActivityByDate.get(day.date);
        if (!existing) {
          activityToCreate.push({
            userId,
            date: new Date(`${day.date}T00:00:00.000Z`),
            contributionCount: day.contributionCount,
          });
        } else if (existing.contributionCount !== day.contributionCount) {
          activityToUpdate.push({
            id: existing.id,
            contributionCount: day.contributionCount,
          });
        }
      }

      if (activityToCreate.length > 0) {
        await transaction.dailyActivity.createMany({ data: activityToCreate });
      }
      await Promise.all(
        activityToUpdate.map(({ id, contributionCount }) =>
          transaction.dailyActivity.update({
            where: { id },
            data: { contributionCount },
          }),
        ),
      );
      const activityDates = activity.map(
        (day) => new Date(`${day.date}T00:00:00.000Z`),
      );
      await transaction.dailyActivity.deleteMany({
        where: {
          userId,
          ...(activityDates.length > 0 ? { date: { notIn: activityDates } } : {}),
        },
      });

      await transaction.syncState.upsert({
        where: { userId },
        update: {
          lastSyncedAt: new Date(),
          rateLimitRemaining: rateLimit.remaining,
          rateLimitResetAt: rateLimit.resetAt,
          totalCommits:
            contributionData.viewer.contributionsCollection
              .totalCommitContributions,
          totalPullRequests:
            contributionData.viewer.contributionsCollection
              .totalPullRequestContributions,
          totalIssues:
            contributionData.viewer.contributionsCollection
              .totalIssueContributions,
          status: "ready",
          errorMessage: null,
        },
        create: {
          userId,
          lastSyncedAt: new Date(),
          rateLimitRemaining: rateLimit.remaining,
          rateLimitResetAt: rateLimit.resetAt,
          totalCommits:
            contributionData.viewer.contributionsCollection
              .totalCommitContributions,
          totalPullRequests:
            contributionData.viewer.contributionsCollection
              .totalPullRequestContributions,
          totalIssues:
            contributionData.viewer.contributionsCollection
              .totalIssueContributions,
          status: "ready",
        },
      });
    });

    return {
      repositoryCount: repositoryResult.repositories.length,
      contributionDayCount: activity.length,
      syncedAt: new Date().toISOString(),
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "GitHub synchronization failed.";
    const githubError =
      error instanceof GitHubApiError ? error : null;
    await prisma.syncState.update({
      where: { userId },
      data: {
        status: "error",
        errorMessage: message,
        rateLimitRemaining: githubError?.rateLimitRemaining,
        rateLimitResetAt: githubError?.rateLimitResetAt,
      },
    });
    throw error;
  }
}
