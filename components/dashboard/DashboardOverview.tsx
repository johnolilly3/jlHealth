"use client";

import Link from "next/link";
import { formatDate, formatDateShort, formatMinutes, kgToLbs, getStatusBg } from "@/lib/utils";
import {
  Scale,
  Moon,
  Activity,
  FlaskConical,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowRight,
  FileText,
  Heart,
  Zap,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Badge } from "@/components/ui/badge";

interface DashboardData {
  latestBody: {
    weight?: number | null;
    bmi?: number | null;
    fatPercent?: number | null;
    date: Date;
  } | null;
  latestSleep: {
    totalSleep?: number | null;
    score?: number | null;
    hrv?: number | null;
    date: Date;
  } | null;
  latestActivity: {
    steps?: number | null;
    readinessScore?: number | null;
    hrv?: number | null;
    date: Date;
  } | null;
  recentLabPanels: Array<{
    id: string;
    name: string;
    date: Date;
    tests: Array<{ name: string; value: number; unit: string; status: string }>;
  }>;
  bodyTrend: Array<{ date: Date; weight: number | null; fatPercent: number | null }>;
  sleepTrend: Array<{ date: Date; totalSleep: number | null; score: number | null; hrv: number | null }>;
  recentDocuments: Array<{ id: string; name: string; type: string; date: Date; aiExtracted: boolean }>;
}

function MetricCard({
  title,
  value,
  unit,
  subtitle,
  icon: Icon,
  color,
  href,
  trend,
}: {
  title: string;
  value: string | number | null | undefined;
  unit?: string;
  subtitle?: string;
  icon: React.ElementType;
  color: string;
  href: string;
  trend?: "up" | "down" | "neutral";
}) {
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <Link href={href} className="block group">
      <div className="bg-card border border-border rounded-2xl p-5 hover:border-primary/30 transition-all hover:shadow-lg hover:shadow-primary/5">
        <div className="flex items-start justify-between mb-3">
          <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center`}>
            <Icon className="w-4.5 h-4.5" />
          </div>
          {trend && (
            <TrendIcon
              className={`w-4 h-4 ${
                trend === "up"
                  ? "text-health-green"
                  : trend === "down"
                  ? "text-health-red"
                  : "text-muted-foreground"
              }`}
            />
          )}
        </div>
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
          <div className="flex items-baseline gap-1">
            {value != null ? (
              <>
                <span className="text-2xl font-bold text-foreground">{value}</span>
                {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
              </>
            ) : (
              <span className="text-sm text-muted-foreground">No data yet</span>
            )}
          </div>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
    </Link>
  );
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color: string }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-xl">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="text-sm font-semibold" style={{ color: p.color }}>
            {p.value} {p.name}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { latestBody, latestSleep, latestActivity, recentLabPanels, bodyTrend, sleepTrend, recentDocuments } = data;

  const weightLbs = latestBody?.weight ? kgToLbs(latestBody.weight) : null;

  const bodyChartData = bodyTrend.map((d) => ({
    date: formatDateShort(d.date),
    weight: d.weight ? Math.round(kgToLbs(d.weight) * 10) / 10 : null,
    fatPct: d.fatPercent ? Math.round(d.fatPercent * 10) / 10 : null,
  }));

  const sleepChartData = sleepTrend.map((d) => ({
    date: formatDateShort(d.date),
    sleep: d.totalSleep ? Math.round((d.totalSleep / 60) * 10) / 10 : null,
    score: d.score,
    hrv: d.hrv,
  }));

  // Count abnormal labs
  const abnormalTests = recentLabPanels.flatMap((p) =>
    p.tests.filter((t) => t.status !== "normal")
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Overview</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          title="Weight"
          value={weightLbs}
          unit="lbs"
          subtitle={latestBody ? formatDate(latestBody.date) : undefined}
          icon={Scale}
          color="bg-health-blue/10 text-health-blue"
          href="/body"
        />
        <MetricCard
          title="Sleep"
          value={latestSleep?.totalSleep ? formatMinutes(latestSleep.totalSleep) : null}
          subtitle={latestSleep?.score ? `Score: ${latestSleep.score}` : undefined}
          icon={Moon}
          color="bg-health-purple/10 text-health-purple"
          href="/sleep"
        />
        <MetricCard
          title="HRV"
          value={latestActivity?.hrv ?? latestSleep?.hrv}
          unit="ms"
          subtitle={latestActivity ? formatDate(latestActivity.date) : undefined}
          icon={Heart}
          color="bg-health-red/10 text-health-red"
          href="/sleep"
        />
        <MetricCard
          title="Labs"
          value={recentLabPanels.length > 0 ? `${abnormalTests.length} flags` : null}
          subtitle={recentLabPanels[0] ? formatDate(recentLabPanels[0].date) : undefined}
          icon={FlaskConical}
          color="bg-health-green/10 text-health-green"
          href="/labs"
          trend={abnormalTests.length === 0 ? "neutral" : "down"}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weight trend */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Weight Trend</h3>
              <p className="text-xs text-muted-foreground">Last 90 days</p>
            </div>
            <Link href="/body" className="text-xs text-primary hover:underline flex items-center gap-1">
              Details <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {bodyChartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={bodyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={45} />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="weight"
                  name="lbs"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
              No weight data yet — <Link href="/body" className="text-primary ml-1 hover:underline">add some</Link>
            </div>
          )}
        </div>

        {/* Sleep trend */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Sleep Trend</h3>
              <p className="text-xs text-muted-foreground">Last 30 days</p>
            </div>
            <Link href="/sleep" className="text-xs text-primary hover:underline flex items-center gap-1">
              Details <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {sleepChartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={sleepChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={35} />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="sleep"
                  name="hrs"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
              No sleep data yet — <Link href="/sleep" className="text-primary ml-1 hover:underline">add some</Link>
            </div>
          )}
        </div>
      </div>

      {/* Recent Labs + Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent lab panels */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Recent Lab Panels</h3>
            <Link href="/labs" className="text-xs text-primary hover:underline flex items-center gap-1">
              All labs <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {recentLabPanels.length > 0 ? (
            <div className="space-y-3">
              {recentLabPanels.slice(0, 4).map((panel) => {
                const flagged = panel.tests.filter((t) => t.status !== "normal");
                return (
                  <Link
                    key={panel.id}
                    href={`/labs/${panel.id}`}
                    className="flex items-center justify-between group hover:bg-accent/50 rounded-xl px-3 py-2 -mx-3 transition-all"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        {panel.name}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDate(panel.date)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {flagged.length > 0 ? (
                        <Badge variant="warning">{flagged.length} flag{flagged.length !== 1 ? "s" : ""}</Badge>
                      ) : (
                        <Badge variant="success">All normal</Badge>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <FlaskConical className="w-8 h-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No lab results yet</p>
              <Link href="/labs" className="text-xs text-primary mt-1 hover:underline">
                Upload your first lab report
              </Link>
            </div>
          )}
        </div>

        {/* Recent Documents */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Recent Documents</h3>
            <Link href="/documents" className="text-xs text-primary hover:underline flex items-center gap-1">
              All docs <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {recentDocuments.length > 0 ? (
            <div className="space-y-3">
              {recentDocuments.slice(0, 4).map((doc) => (
                <Link
                  key={doc.id}
                  href={`/documents`}
                  className="flex items-center gap-3 group hover:bg-accent/50 rounded-xl px-3 py-2 -mx-3 transition-all"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                      {doc.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(doc.date)}</p>
                  </div>
                  {doc.aiExtracted && (
                    <Badge variant="success" className="flex-shrink-0">
                      <Zap className="w-3 h-3 mr-1" />
                      Extracted
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <FileText className="w-8 h-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No documents yet</p>
              <Link href="/documents" className="text-xs text-primary mt-1 hover:underline">
                Upload your first document
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
