"use client";

import Image from "next/image";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleDot,
  Clock3,
  Code2,
  ExternalLink,
  GitCommitHorizontal,
  GitFork,
  GitPullRequest,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Users,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { DashboardData } from "@/lib/dashboard";

type Props = {
  data: DashboardData | null;
  isSignedIn: boolean;
  aiEnabled: boolean;
};

type Range = "week" | "month" | "year";

const palette = ["#9a7bff", "#61d5b3", "#5ba8ff", "#ffae6b", "#e879f9", "#f07891"];

function number(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(value);
}

function dayLabel(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

function relativeDate(value: string | null) {
  if (!value) return "Not synced yet";
  const days = Math.floor(
    (Date.now() - new Date(value).getTime()) / (1000 * 60 * 60 * 24),
  );
  if (days < 1) return "Synced today";
  if (days === 1) return "Synced yesterday";
  return `Synced ${days} days ago`;
}

function heatLevel(count: number) {
  if (count === 0) return "bg-panel-raised";
  if (count <= 3) return "bg-violet-950";
  if (count <= 7) return "bg-violet-800";
  if (count <= 14) return "bg-violet-600";
  return "bg-violet-400";
}

function buildHeatmap(activity: DashboardData["activity"]) {
  const counts = new Map(activity.map((day) => [day.date, day.count]));
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 363);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const weeks: Array<Array<{ date: string; count: number }>> = [];
  for (let week = 0; week < 53; week += 1) {
    const days = [];
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const current = new Date(start);
      current.setUTCDate(start.getUTCDate() + week * 7 + weekday);
      const date = current.toISOString().slice(0, 10);
      days.push({ date, count: counts.get(date) ?? 0 });
    }
    weeks.push(days);
  }
  return weeks;
}

function buildChartData(activity: DashboardData["activity"], range: Range) {
  const days = range === "week" ? 7 : range === "month" ? 30 : 365;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const filtered = activity.filter(
    (day) => new Date(`${day.date}T00:00:00Z`) >= start,
  );
  if (range === "year") {
    const monthly = new Map<string, number>();
    for (const day of filtered) {
      const month = day.date.slice(0, 7);
      monthly.set(month, (monthly.get(month) ?? 0) + day.count);
    }
    return [...monthly.entries()].map(([month, count]) => ({
      label: dayLabel(`${month}-01`, { month: "short" }),
      contributions: count,
    }));
  }
  return filtered.map((day) => ({
    label: dayLabel(day.date, range === "week" ? { weekday: "short" } : { day: "numeric" }),
    contributions: day.count,
  }));
}

function bestWeekday(activity: DashboardData["activity"]) {
  const totals = new Map<string, number>();
  for (const day of activity) {
    const weekday = dayLabel(day.date, { weekday: "long" });
    totals.set(weekday, (totals.get(weekday) ?? 0) + day.count);
  }
  const strongestDay = [...totals.entries()].sort((a, b) => b[1] - a[1])[0];
  return strongestDay?.[1] ? strongestDay : undefined;
}

function Panel({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`rounded-2xl border border-line bg-panel ${className}`}>
      {children}
    </section>
  );
}

function BrandMark() {
  return (
    <div className="relative grid size-8 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-400 to-indigo-600 shadow-[0_0_26px_rgba(139,92,246,0.28)]">
      <Activity aria-hidden="true" className="size-[17px] text-white" strokeWidth={2.7} />
    </div>
  );
}

function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-shell px-5 text-primary">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(124,58,237,0.18),transparent_56%)]" />
      <nav className="relative mx-auto flex h-20 max-w-7xl items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark />
          <span className="text-[17px] font-semibold tracking-tight">gitpulse</span>
          <span className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-muted">BETA</span>
        </div>
        <Button onClick={() => signIn("github")} className="gap-2">
          <GitFork size={16} /> Continue with GitHub
        </Button>
      </nav>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 pb-20 pt-16 md:grid-cols-[1.05fr_0.95fr] md:pb-32 md:pt-24">
        <div className="max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.07] px-3 py-1.5 text-xs font-medium text-violet-200">
            <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            Your GitHub activity, in focus
          </div>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.055em] sm:text-6xl lg:text-[70px]">
            Make your work
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-indigo-300 to-cyan-200 bg-clip-text text-transparent">
              visible.
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
            A clear view of your developer journey. Track contribution rhythms,
            explore your repositories, and find the patterns behind your best work.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Button size="lg" onClick={() => signIn("github")}>
              <GitFork size={18} /> Connect GitHub
              <ArrowUpRight size={16} />
            </Button>
            <span className="flex items-center gap-2 text-xs text-muted">
              <ShieldCheck size={15} className="text-emerald-400" />
              Your token stays server-side
            </span>
          </div>
          <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 border-t border-line pt-6 text-xs text-muted">
            <span className="flex items-center gap-2"><GitCommitHorizontal size={15} /> Contribution insights</span>
            <span className="flex items-center gap-2"><Code2 size={15} /> Repository analytics</span>
            <span className="flex items-center gap-2"><Sparkles size={15} /> Personalized patterns</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[500px]">
          <div className="absolute -inset-12 rounded-full bg-violet-500/[0.08] blur-3xl" />
          <div className="relative rotate-[1deg] rounded-2xl border border-white/[0.09] bg-[#0d1018]/90 p-4 shadow-[0_30px_100px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div className="flex items-center gap-2">
                <BrandMark />
                <div>
                  <p className="text-xs font-semibold">Activity overview</p>
                  <p className="mt-0.5 text-[10px] text-muted">Connect to reveal your data</p>
                </div>
              </div>
              <span className="rounded-md border border-line px-2 py-1 text-[10px] text-muted">Last 12 months</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {["Commits", "Repositories", "Stars"].map((item) => (
                <div key={item} className="rounded-xl border border-line bg-white/[0.025] p-3">
                  <div className="h-2 w-14 rounded bg-white/[0.08]" />
                  <p className="mt-3 text-[10px] text-muted">{item}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-line bg-white/[0.02] p-4">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-medium">Contribution activity</span>
                <CalendarDays size={14} className="text-muted" />
              </div>
              <div className="flex gap-[3px]">
                {Array.from({ length: 28 }, (_, week) => (
                  <div key={week} className="grid flex-1 gap-[3px]">
                    {Array.from({ length: 7 }, (_, day) => (
                      <div key={day} className={`aspect-square rounded-[2px] ${((week * 9 + day * 5) % 7) > 3 ? "bg-violet-500/40" : "bg-white/[0.05]"}`} />
                    ))}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-muted">Real activity appears after you connect GitHub</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-white/[0.02] p-4">
                <p className="text-[10px] text-muted">Language mix</p>
                <div className="mt-3 flex items-center gap-3">
                  <div className="size-12 rounded-full border-[6px] border-violet-500/70 border-r-cyan-400/60 border-b-emerald-400/70" />
                  <div className="space-y-2"><div className="h-1.5 w-16 rounded bg-white/10" /><div className="h-1.5 w-12 rounded bg-white/[0.06]" /></div>
                </div>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] p-4">
                <p className="text-[10px] text-muted">Activity trend</p>
                <div className="mt-3 flex h-10 items-end gap-1">
                  {[17, 26, 19, 34, 24, 40, 30, 48, 37, 54, 43, 61, 46, 70, 56].map((height, index) => (
                    <div key={index} className="flex-1 rounded-t-sm bg-gradient-to-t from-violet-700/50 to-violet-400/80" style={{ height: `${height}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-7 rounded-xl border border-line bg-panel/90 px-4 py-3 shadow-xl backdrop-blur">
            <p className="flex items-center gap-2 text-xs font-medium"><Sparkles size={14} className="text-violet-300" /> Your patterns, made clear</p>
            <p className="mt-1 text-[10px] text-muted">Private by design. Built on your GitHub data.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  detail: string;
  icon: typeof Star;
  accent: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-violet-400/20 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={`grid size-8 place-items-center rounded-lg ${accent}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight sm:text-[28px]">{number(value)}</p>
      <p className="mt-1 text-[11px] text-muted">{detail}</p>
    </motion.div>
  );
}

function Dashboard({ data, aiEnabled }: { data: DashboardData; aiEnabled: boolean }) {
  const router = useRouter();
  const [range, setRange] = useState<Range>("month");
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [sort, setSort] = useState<"stars" | "updated">("stars");
  const [showAllRepositories, setShowAllRepositories] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const heatmap = useMemo(() => buildHeatmap(data.activity), [data.activity]);
  const chartData = useMemo(
    () => buildChartData(data.activity, range),
    [data.activity, range],
  );
  const languages = useMemo(
    () =>
      [...new Set(data.repositories.map((repo) => repo.language).filter(Boolean))]
        .sort((a, b) => a!.localeCompare(b!)) as string[],
    [data.repositories],
  );
  const languageData = useMemo(() => {
    const counts = data.repositories.reduce<Record<string, number>>((result, repo) => {
      if (repo.language) result[repo.language] = (result[repo.language] ?? 0) + 1;
      return result;
    }, {});
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, value]) => ({ name, value }));
  }, [data.repositories]);
  const filteredRepositories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return data.repositories
      .filter((repo) => {
        const matchesQuery =
          !normalizedQuery ||
          repo.name.toLowerCase().includes(normalizedQuery) ||
          (repo.description ?? "").toLowerCase().includes(normalizedQuery) ||
          repo.topics.some((topic) => topic.toLowerCase().includes(normalizedQuery));
        const matchesLanguage = language === "all" || repo.language === language;
        return matchesQuery && matchesLanguage;
      })
      .sort((a, b) =>
        sort === "stars"
          ? b.stars - a.stars
          : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }, [data.repositories, language, query, sort]);
  const weekday = useMemo(() => bestWeekday(data.activity), [data.activity]);
  const last30Days = useMemo(() => {
    const threshold = new Date();
    threshold.setUTCDate(threshold.getUTCDate() - 29);
    return data.activity.filter(
      (day) =>
        day.count > 0 && new Date(`${day.date}T00:00:00Z`) >= threshold,
    ).length;
  }, [data.activity]);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("gitpulse-theme");
    const selectedTheme = savedTheme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = selectedTheme;
  }, []);

  async function synchronize() {
    setSyncing(true);
    setSyncError(null);
    try {
      const response = await fetch("/api/sync", { method: "POST" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sync GitHub.");
      router.refresh();
    } catch (error) {
      setSyncError(
        error instanceof Error ? error.message : "Could not sync GitHub.",
      );
    } finally {
      setSyncing(false);
    }
  }

  async function generateInsights() {
    setAiLoading(true);
    setAiError(null);
    setAiText(null);
    try {
      const response = await fetch("/api/insights", { method: "POST" });
      const result = (await response.json()) as {
        insights?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error ?? "Could not generate insights.");
      setAiText(result.insights ?? null);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Could not generate insights.");
    } finally {
      setAiLoading(false);
    }
  }

  function toggleTheme() {
    const nextTheme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("gitpulse-theme", nextTheme);
  }

  const synced = data.sync.status === "ready";
  const heatmapHasData = data.activity.length > 0;

  return (
    <div className="min-h-screen bg-shell text-primary">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col border-r border-line bg-shell px-4 py-5 lg:flex">
        <a href="#overview" className="flex items-center gap-3 px-2">
          <BrandMark />
          <span className="text-[16px] font-semibold tracking-tight">gitpulse</span>
          <span className="ml-auto rounded border border-line px-1.5 py-0.5 text-[9px] text-muted">BETA</span>
        </a>
        <div className="mt-9 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">Workspace</div>
        <nav className="mt-3 space-y-1">
          {[
            { label: "Overview", icon: Activity, href: "#overview", active: true },
            { label: "Repositories", icon: Code2, href: "#repositories" },
            { label: "Activity", icon: CalendarDays, href: "#activity" },
            { label: "Insights", icon: Sparkles, href: "#insights" },
          ].map(({ label, icon: Icon, href, active }) => (
            <a key={label} href={href} className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] transition-colors ${active ? "bg-panel-raised font-medium text-primary" : "text-muted hover:bg-panel-raised hover:text-primary"}`}>
              <Icon size={16} className={active ? "text-violet-300" : ""} />
              {label}
            </a>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="rounded-xl border border-line bg-panel p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className={`size-1.5 rounded-full ${synced ? "bg-emerald-400" : "bg-amber-400"}`} />
              {synced ? "GitHub connected" : "Waiting for first sync"}
            </div>
            <p className="mt-2 text-[10px] leading-4 text-muted">{relativeDate(data.sync.lastSyncedAt)}</p>
            <button onClick={synchronize} disabled={syncing} className="mt-3 text-[11px] font-medium text-violet-300 transition hover:text-violet-200 disabled:opacity-50">
              {syncing ? "Syncing…" : "Sync now"} <ArrowUpRight size={12} className="ml-1 inline" />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-xl px-2 py-2">
            {data.profile.avatarUrl ? (
              <Image src={data.profile.avatarUrl} alt="" width={34} height={34} unoptimized className="size-[34px] rounded-full border border-line object-cover" />
            ) : (
              <span className="grid size-[34px] place-items-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-200">
                {(data.profile.name ?? data.profile.login ?? "G").slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{data.profile.name ?? data.profile.login ?? "GitHub developer"}</p>
              <p className="truncate text-[10px] text-muted">{data.profile.login ? `@${data.profile.login}` : "Profile pending sync"}</p>
            </div>
            <button aria-label="Sign out" onClick={() => signOut({ callbackUrl: "/" })} className="text-muted transition hover:text-primary"><ChevronDown size={15} /></button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[238px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-shell/85 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex items-center gap-3">
            <div className="lg:hidden"><BrandMark /></div>
            <div className="hidden text-[12px] text-muted sm:block">Workspace <span className="px-1.5 text-faint">/</span><span className="text-primary">Overview</span></div>
            <div className="text-[13px] font-medium sm:hidden">Overview</div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden h-9 w-[210px] items-center gap-2 rounded-lg border border-line bg-panel px-3 md:flex">
              <Search size={14} className="text-muted" />
              <input aria-label="Search repositories" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search repositories..." className="w-full bg-transparent text-xs outline-none placeholder:text-faint" />
              <kbd className="rounded border border-line px-1 py-0.5 text-[9px] text-faint">/</kbd>
            </div>
            <button onClick={toggleTheme} aria-label="Toggle color theme" className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:bg-panel-raised hover:text-primary">
              <Sun size={15} />
            </button>
            <Button size="sm" onClick={synchronize} disabled={syncing} className="h-9">
              <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">{syncing ? "Syncing" : "Sync data"}</span>
            </Button>
            <button aria-label="Sign out" onClick={() => signOut({ callbackUrl: "/" })} className="ml-1 text-muted hover:text-primary lg:hidden"><X size={17} /></button>
          </div>
        </header>

        <main id="overview" className="mx-auto max-w-[1450px] px-4 pb-16 pt-7 sm:px-7 sm:pt-9 lg:px-9">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2 text-[11px] text-muted">
                <span className={`size-1.5 rounded-full ${synced ? "bg-emerald-400" : "bg-amber-400"}`} />
                {relativeDate(data.sync.lastSyncedAt)}
                {data.sync.rateLimitRemaining !== null && <span className="text-faint">· {data.sync.rateLimitRemaining} API requests remaining</span>}
              </div>
              <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] sm:text-[32px]">Your developer footprint</h1>
              <p className="mt-1.5 text-sm text-muted">A living snapshot of your work across GitHub.</p>
            </div>
            <div className="flex items-center gap-2">
              <a href={data.profile.login ? `https://github.com/${data.profile.login}` : "https://github.com"} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-medium text-muted transition hover:text-primary">
                <GitFork size={14} /> GitHub profile <ExternalLink size={12} />
              </a>
              <Button variant="secondary" size="sm" onClick={() => signOut({ callbackUrl: "/" })} className="hidden sm:inline-flex">Sign out</Button>
            </div>
          </div>

          <AnimatePresence>
            {(syncError || data.sync.errorMessage) && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-5 flex items-start justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">
                <span>{syncError ?? data.sync.errorMessage}</span>
                <button aria-label="Dismiss error" onClick={() => setSyncError(null)}><X size={14} /></button>
              </motion.div>
            )}
          </AnimatePresence>

          {!synced && (
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-violet-400/20 bg-gradient-to-r from-violet-500/[0.09] to-indigo-500/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-violet-200"><GitFork size={17} /></span>
                <div>
                  <p className="text-sm font-medium">Your real GitHub data is one sync away</p>
                  <p className="mt-1 text-xs leading-5 text-muted">GitPulse reads your profile, accessible repositories, and contribution calendar. Nothing is fabricated.</p>
                </div>
              </div>
              <Button size="sm" onClick={synchronize} disabled={syncing} className="shrink-0">
                <RefreshCw size={13} className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync GitHub"}
              </Button>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Repositories" value={data.stats.repositories} detail="Accessible repositories" icon={Code2} accent="bg-violet-400/10 text-violet-300" />
            <StatCard label="Stars earned" value={data.stats.stars} detail="Across your repositories" icon={Star} accent="bg-amber-400/10 text-amber-300" />
            <StatCard label="Followers" value={data.stats.followers} detail={`${number(data.stats.following)} following`} icon={Users} accent="bg-sky-400/10 text-sky-300" />
            <StatCard label="Commits" value={data.stats.commits} detail="Contributions · last 12 months" icon={GitCommitHorizontal} accent="bg-emerald-400/10 text-emerald-300" />
            <StatCard label="Pull requests" value={data.stats.pullRequests} detail="Contributions · last 12 months" icon={GitPullRequest} accent="bg-indigo-400/10 text-indigo-300" />
            <StatCard label="Issues" value={data.stats.issues} detail="Contributions · last 12 months" icon={CircleDot} accent="bg-rose-400/10 text-rose-300" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.62fr_1fr]">
            <Panel id="activity" className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">Contribution activity</h2>
                  <p className="mt-1 text-[11px] text-muted">Your GitHub contribution rhythm, over time</p>
                </div>
                <div className="flex rounded-lg border border-line bg-shell p-0.5">
                  {(["week", "month", "year"] as const).map((item) => (
                    <button key={item} onClick={() => setRange(item)} className={`rounded-md px-2.5 py-1.5 text-[10px] font-medium capitalize transition ${range === item ? "bg-panel-raised text-primary shadow-sm" : "text-muted hover:text-primary"}`}>
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              {heatmapHasData ? (
                <div className="mt-5 h-[205px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 3, bottom: 0, left: -21 }}>
                      <defs>
                        <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#9a7bff" stopOpacity={0.28} />
                          <stop offset="92%" stopColor="#9a7bff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" />
                      <XAxis dataKey="label" tick={{ fill: "var(--chart-muted)", fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={23} />
                      <YAxis allowDecimals={false} tick={{ fill: "var(--chart-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--chart-grid)", borderRadius: 10, color: "var(--text-primary)", fontSize: 11 }} />
                      <Area type="monotone" dataKey="contributions" name="Contributions" stroke="#9a7bff" strokeWidth={2} fill="url(#activityFill)" activeDot={{ r: 4, fill: "#c4b5fd", strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-5 grid h-[205px] place-items-center rounded-xl border border-dashed border-line bg-shell/50 px-6 text-center">
                  <div><Activity className="mx-auto size-6 text-faint" /><p className="mt-3 text-xs font-medium">No contribution history yet</p><p className="mt-1 text-[11px] text-muted">Sync your GitHub account to load your activity.</p></div>
                </div>
              )}
              <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[10px] text-muted">
                <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-violet-400" /> Contribution count</span>
                <span>{range === "week" ? "Last 7 days" : range === "month" ? "Last 30 days" : "Last 12 months"}</span>
              </div>
            </Panel>

            <Panel className="overflow-hidden p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Contribution map</h2>
                  <p className="mt-1 text-[11px] text-muted">Daily activity · past year</p>
                </div>
                <CalendarDays size={16} className="text-muted" />
              </div>
              {heatmapHasData ? (
                <div className="mt-5 overflow-x-auto pb-2">
                  <div className="flex min-w-[510px] gap-[3px]">
                    {heatmap.map((week, weekIndex) => (
                      <div key={weekIndex} className="grid flex-1 grid-rows-7 gap-[3px]">
                        {week.map(({ date, count }) => (
                          <div key={date} title={`${count} contributions on ${date}`} className={`aspect-square rounded-[3px] ${heatLevel(count)} ${date > new Date().toISOString().slice(0, 10) ? "opacity-0" : ""}`} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid h-[126px] place-items-center rounded-xl border border-dashed border-line text-center text-[11px] text-muted">Sync to populate your contribution map</div>
              )}
              <div className="mt-3 flex items-center justify-between text-[10px] text-faint">
                <span>Less</span>
                <div className="flex items-center gap-[3px]">{["bg-panel-raised", "bg-violet-950", "bg-violet-800", "bg-violet-600", "bg-violet-400"].map((color) => <span key={color} className={`size-[10px] rounded-[2px] ${color}`} />)}</div>
                <span>More</span>
              </div>
              {data.profile.login && (
                <a href={`https://github.com/${data.profile.login}?tab=overview`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-violet-300 hover:text-violet-200">
                  View on GitHub <ArrowUpRight size={12} />
                </a>
              )}
            </Panel>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Panel id="repositories" className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Repositories</h2>
                  <p className="mt-1 text-[11px] text-muted">Search and explore your GitHub projects</p>
                </div>
                <div className="flex gap-2">
                  <div className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-shell px-2.5 md:hidden">
                    <Search size={13} className="shrink-0 text-muted" />
                    <input aria-label="Search repositories" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search..." className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-faint" />
                  </div>
                  <label className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-shell px-2.5">
                    <span className="sr-only">Filter by language</span>
                    <select aria-label="Filter by language" value={language} onChange={(event) => setLanguage(event.target.value)} className="max-w-[120px] bg-transparent text-[11px] text-muted outline-none">
                      <option value="all">All languages</option>
                      {languages.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                    <ChevronDown size={12} className="text-faint" />
                  </label>
                  <label className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-shell px-2.5">
                    <span className="sr-only">Sort repositories</span>
                    <select aria-label="Sort repositories" value={sort} onChange={(event) => setSort(event.target.value as "stars" | "updated")} className="bg-transparent text-[11px] text-muted outline-none">
                      <option value="stars">Top starred</option>
                      <option value="updated">Recently updated</option>
                    </select>
                    <ChevronDown size={12} className="text-faint" />
                  </label>
                </div>
              </div>
              {filteredRepositories.length > 0 ? (
                <div className="mt-4 grid gap-2.5 md:grid-cols-2">
                  {filteredRepositories.slice(0, showAllRepositories ? undefined : 8).map((repo, index) => (
                    <motion.a key={repo.id} href={repo.htmlUrl} target="_blank" rel="noreferrer" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.035, 0.2) }} className="group rounded-xl border border-line bg-shell/70 p-3.5 transition hover:border-violet-400/25 hover:bg-panel-raised">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Code2 size={14} className="shrink-0 text-violet-300" />
                            <h3 className="truncate text-xs font-semibold group-hover:text-violet-200">{repo.name}</h3>
                            {repo.isPrivate && <span className="rounded border border-line px-1 py-0.5 text-[8px] uppercase tracking-wide text-faint">Private</span>}
                          </div>
                          <p className="mt-2 line-clamp-2 min-h-[30px] text-[10px] leading-[15px] text-muted">{repo.description || "No description provided."}</p>
                        </div>
                        <ExternalLink size={13} className="mt-0.5 shrink-0 text-faint transition group-hover:text-violet-300" />
                      </div>
                      <div className="mt-3 flex items-center gap-3 border-t border-line pt-2.5 text-[10px] text-muted">
                        <span className="flex items-center gap-1"><Star size={11} className="text-amber-300" /> {number(repo.stars)}</span>
                        <span className="flex items-center gap-1"><GitFork size={11} /> {number(repo.forks)}</span>
                        {repo.language && <span className="flex min-w-0 items-center gap-1.5"><span className="size-1.5 rounded-full bg-sky-400" /> <span className="truncate">{repo.language}</span></span>}
                        <span className="ml-auto flex shrink-0 items-center gap-1 text-faint"><Clock3 size={10} /> {dayLabel(repo.updatedAt.slice(0, 10), { month: "short", day: "numeric" })}</span>
                      </div>
                    </motion.a>
                  ))}
                </div>
              ) : (
                <div className="mt-4 grid min-h-[180px] place-items-center rounded-xl border border-dashed border-line px-5 text-center">
                  <div><Code2 className="mx-auto size-6 text-faint" /><p className="mt-3 text-xs font-medium">{data.repositories.length === 0 ? "No repositories loaded" : "No repositories match"}</p><p className="mt-1 text-[11px] text-muted">{data.repositories.length === 0 ? "Sync GitHub to discover your repositories." : "Try another search or language filter."}</p>{query && <button onClick={() => { setQuery(""); setLanguage("all"); }} className="mt-2 text-[11px] text-violet-300">Clear filters</button>}</div>
                </div>
              )}
              {filteredRepositories.length > 8 && (
                <button
                  onClick={() => setShowAllRepositories((showing) => !showing)}
                  className="mt-3 w-full text-center text-[10px] font-medium text-violet-300 hover:text-violet-200"
                >
                  {showAllRepositories
                    ? "Show fewer repositories"
                    : `Show all ${filteredRepositories.length} repositories`}
                </button>
              )}
            </Panel>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
              <Panel className="p-4 sm:p-5">
                <div className="flex items-start justify-between">
                  <div><h2 className="text-sm font-semibold">Languages</h2><p className="mt-1 text-[11px] text-muted">By repository count</p></div>
                  <Code2 size={16} className="text-muted" />
                </div>
                {languageData.length ? (
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-[138px] w-[138px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={languageData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={63} paddingAngle={3} stroke="none">
                            {languageData.map((item, index) => <Cell key={item.name} fill={palette[index % palette.length]} />)}
                          </Pie>
                          <Tooltip contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--chart-grid)", borderRadius: 10, color: "var(--text-primary)", fontSize: 11 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="min-w-0 flex-1 space-y-2.5">
                      {languageData.slice(0, 5).map((item, index) => <div key={item.name} className="flex items-center gap-2 text-[10px]"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} /><span className="min-w-0 flex-1 truncate text-muted">{item.name}</span><span className="font-medium">{item.value}</span></div>)}
                    </div>
                  </div>
                ) : <div className="grid h-[145px] place-items-center text-center text-[11px] text-muted">Language insights will appear when repositories are synced.</div>}
              </Panel>

              <Panel className="p-4 sm:p-5">
                <div className="flex items-start justify-between">
                  <div><h2 className="text-sm font-semibold">Profile snapshot</h2><p className="mt-1 text-[11px] text-muted">A little about you</p></div>
                  <GitFork size={16} className="text-muted" />
                </div>
                <div className="mt-4 flex items-center gap-3">
                  {data.profile.avatarUrl ? <Image src={data.profile.avatarUrl} alt={`${data.profile.login ?? "GitHub"} avatar`} width={42} height={42} unoptimized className="size-[42px] rounded-full border border-line object-cover" /> : <span className="grid size-[42px] place-items-center rounded-full bg-violet-500/15 text-sm font-semibold text-violet-200">{(data.profile.name ?? data.profile.login ?? "G").slice(0, 1).toUpperCase()}</span>}
                  <div className="min-w-0"><p className="truncate text-xs font-semibold">{data.profile.name ?? data.profile.login ?? "GitHub profile"}</p><p className="mt-0.5 truncate text-[10px] text-muted">{data.profile.login ? `@${data.profile.login}` : "Sync to load profile"}</p></div>
                </div>
                <p className="mt-3 line-clamp-2 min-h-[30px] text-[10px] leading-[15px] text-muted">{data.profile.bio || "Add a bio on GitHub to tell your story."}</p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-line pt-3 text-[10px] text-muted">
                  {data.profile.location && <span className="flex items-center gap-1"><MapPin size={11} />{data.profile.location}</span>}
                  {data.profile.company && <span className="flex items-center gap-1"><Building2 size={11} />{data.profile.company}</span>}
                  {data.profile.blog && <a className="flex items-center gap-1 hover:text-violet-300" href={data.profile.blog.startsWith("http") ? data.profile.blog : `https://${data.profile.blog}`} target="_blank" rel="noreferrer"><Globe2 size={11} />Website</a>}
                  {!data.profile.location && !data.profile.company && !data.profile.blog && <span>Profile details are synced from GitHub.</span>}
                </div>
              </Panel>
            </div>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.25fr]">
            <Panel id="insights" className="p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div><div className="flex items-center gap-2"><Sparkles size={15} className="text-violet-300" /><h2 className="text-sm font-semibold">Developer insights</h2></div><p className="mt-1.5 text-[11px] text-muted">Patterns discovered in your actual activity</p></div>
                {weekday && <span className="rounded-lg border border-line bg-shell px-2.5 py-1.5 text-[10px] text-muted">Top day · <span className="font-medium text-primary">{weekday[0]}</span></span>}
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-shell/70 p-3">
                  <p className="flex items-center gap-2 text-[10px] text-muted"><CalendarDays size={12} className="text-emerald-300" /> CONSISTENCY</p>
                  <p className="mt-2 text-xs font-medium">{last30Days} active {last30Days === 1 ? "day" : "days"} this month</p>
                  <p className="mt-1 text-[10px] leading-4 text-muted">{last30Days ? "A steady cadence gives projects room to grow." : "Your recent GitHub calendar is quiet."}</p>
                </div>
                <div className="rounded-xl border border-line bg-shell/70 p-3">
                  <p className="flex items-center gap-2 text-[10px] text-muted"><Star size={12} className="text-amber-300" /> COMMUNITY</p>
                  <p className="mt-2 text-xs font-medium">{number(data.stats.stars)} stars across your work</p>
                  <p className="mt-1 text-[10px] leading-4 text-muted">{data.stats.repositories ? "Your repositories are reaching developers." : "Sync repositories to see their reach."}</p>
                </div>
              </div>
              {aiEnabled && (
                <div className="mt-3 rounded-xl border border-violet-400/15 bg-violet-400/[0.045] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><p className="text-[11px] font-medium">AI-powered reflection</p><p className="mt-1 text-[10px] text-muted">Only aggregate activity counts and language mix are shared when you generate.</p></div>
                    <Button size="sm" variant="secondary" onClick={generateInsights} disabled={aiLoading} className="h-8">
                      {aiLoading ? <RefreshCw size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      {aiLoading ? "Thinking…" : "Generate"}
                    </Button>
                  </div>
                  {aiError && <p role="alert" className="mt-2 text-[10px] text-rose-300">{aiError}</p>}
                  {aiText && <p className="mt-3 whitespace-pre-line border-t border-line pt-3 text-[11px] leading-5 text-muted">{aiText}</p>}
                </div>
              )}
            </Panel>

            <Panel className="p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div><h2 className="text-sm font-semibold">Quick summary</h2><p className="mt-1 text-[11px] text-muted">Your public GitHub footprint at a glance</p></div>
                <ArrowUpRight size={16} className="text-muted" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Public repositories", value: data.profile.publicRepos, icon: Code2 },
                  { label: "Following", value: data.stats.following, icon: Users },
                  { label: "Top repository", value: data.repositories[0]?.name ?? "—", icon: Star, text: true },
                  { label: "Last activity", value: data.activity.filter((day) => day.count > 0).slice(-1)[0]?.date ? dayLabel(data.activity.filter((day) => day.count > 0).slice(-1)[0].date, { month: "short", day: "numeric" }) : "—", icon: Clock3, text: true },
                ].map(({ label, value, icon: Icon, text }) => (
                  <div key={label} className="rounded-xl border border-line bg-shell/70 p-3">
                    <div className="flex items-center justify-between"><p className="text-[10px] text-muted">{label}</p><Icon size={12} className="text-faint" /></div>
                    <p className={`mt-3 truncate font-semibold ${text ? "text-xs" : "text-lg"}`}>{typeof value === "number" ? number(value) : value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-shell/70 px-3 py-2.5 text-[10px] text-muted">
                <ShieldCheck size={13} className="shrink-0 text-emerald-300" />
                GitHub access tokens are stored server-side and never sent to your browser.
                {data.sync.rateLimitResetAt && data.sync.rateLimitRemaining !== null && data.sync.rateLimitRemaining < 10 && <span className="ml-auto shrink-0">Rate limit resets {dayLabel(data.sync.rateLimitResetAt.slice(0, 10), { month: "short", day: "numeric" })}</span>}
              </div>
            </Panel>
          </div>
          <footer className="mt-8 flex flex-col gap-2 border-t border-line pt-5 text-[10px] text-faint sm:flex-row sm:items-center sm:justify-between">
            <span>GitPulse · Developer Analytics</span>
            <span>Activity and repository data from the GitHub API · refreshed on demand</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export function DashboardApp({ data, isSignedIn, aiEnabled }: Props) {
  if (!isSignedIn || !data) return <LandingPage />;
  return <Dashboard data={data} aiEnabled={aiEnabled} />;
}
