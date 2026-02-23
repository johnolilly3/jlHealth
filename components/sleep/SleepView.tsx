"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDate, formatDateShort, formatMinutes } from "@/lib/utils";
import { Moon, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell,
} from "recharts";

interface SleepRecord {
  id: string;
  date: Date;
  totalSleep?: number | null;
  remSleep?: number | null;
  deepSleep?: number | null;
  lightSleep?: number | null;
  awake?: number | null;
  efficiency?: number | null;
  hrv?: number | null;
  score?: number | null;
  source: string;
}

function AddSleepDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    totalSleep: "",
    remSleep: "",
    deepSleep: "",
    lightSleep: "",
    hrv: "",
    score: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const body: Record<string, unknown> = { date: form.date, source: "manual" };
      if (form.totalSleep) body.totalSleep = parseInt(form.totalSleep);
      if (form.remSleep) body.remSleep = parseInt(form.remSleep);
      if (form.deepSleep) body.deepSleep = parseInt(form.deepSleep);
      if (form.lightSleep) body.lightSleep = parseInt(form.lightSleep);
      if (form.hrv) body.hrv = parseFloat(form.hrv);
      if (form.score) body.score = parseInt(form.score);

      const res = await fetch("/api/sleep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast.success("Sleep record saved!");
      router.refresh();
      onClose();
    } catch {
      toast.error("Failed to save sleep record");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Sleep Record</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 mt-2">
          {[
            { key: "date", label: "Date", type: "date" },
            { key: "totalSleep", label: "Total Sleep (minutes)", type: "number", placeholder: "e.g. 450" },
            { key: "remSleep", label: "REM Sleep (minutes)", type: "number", placeholder: "e.g. 90" },
            { key: "deepSleep", label: "Deep Sleep (minutes)", type: "number", placeholder: "e.g. 60" },
            { key: "hrv", label: "HRV (ms)", type: "number", placeholder: "e.g. 45" },
            { key: "score", label: "Sleep Score (0-100)", type: "number", placeholder: "e.g. 82" },
          ].map(({ key, label, type, placeholder }) => (
            <div key={key}>
              <label className="text-xs font-medium text-muted-foreground block mb-1">{label}</label>
              <input
                type={type}
                value={form[key as keyof typeof form]}
                placeholder={placeholder}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full px-3 py-2 bg-background border border-border rounded-xl text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          ))}
          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm" disabled={loading}>{loading ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const SleepTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color: string }>; label?: string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-xl">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-semibold" style={{ color: p.color }}>
          {p.name}: {p.value}{p.name === "Hours" ? "h" : p.name === "Score" ? "" : " ms"}
        </p>
      ))}
    </div>
  );
};

export default function SleepView({ records, ouraConnected }: { records: SleepRecord[]; ouraConnected: boolean }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const chartData = [...records].reverse().map((r) => ({
    date: formatDateShort(r.date),
    hours: r.totalSleep ? Math.round((r.totalSleep / 60) * 10) / 10 : null,
    score: r.score,
    hrv: r.hrv,
    deep: r.deepSleep ? Math.round(r.deepSleep / 60 * 10) / 10 : null,
    rem: r.remSleep ? Math.round(r.remSleep / 60 * 10) / 10 : null,
    light: r.lightSleep ? Math.round(r.lightSleep / 60 * 10) / 10 : null,
  }));

  const latest = records[0];
  const avgSleep = records.length
    ? Math.round(records.filter((r) => r.totalSleep).reduce((s, r) => s + (r.totalSleep || 0), 0) / records.filter((r) => r.totalSleep).length)
    : null;
  const avgHrv = records.length
    ? Math.round(records.filter((r) => r.hrv).reduce((s, r) => s + (r.hrv || 0), 0) / records.filter((r) => r.hrv).length * 10) / 10
    : null;

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/integrations/oura/sync", { method: "POST" });
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      toast.success(`Synced ${data.synced} sleep records`);
      router.refresh();
    } catch {
      toast.error("Failed to sync Oura data");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sleep</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{records.length} nights tracked</p>
        </div>
        <div className="flex gap-2">
          {ouraConnected && (
            <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing}>
              <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
              Sync Oura
            </Button>
          )}
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Entry
          </Button>
        </div>
      </div>

      {/* Stats */}
      {latest && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Last Night", value: latest.totalSleep ? formatMinutes(latest.totalSleep) : "–" },
            { label: "Sleep Score", value: latest.score ? `${latest.score}` : "–", unit: "/100" },
            { label: "Avg Sleep (30d)", value: avgSleep ? formatMinutes(avgSleep) : "–" },
            { label: "Avg HRV (30d)", value: avgHrv ? `${avgHrv}` : "–", unit: " ms" },
          ].map(({ label, value, unit }) => (
            <div key={label} className="bg-card border border-border rounded-2xl p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
              <p className="text-2xl font-bold text-foreground">
                {value}
                {unit && <span className="text-sm text-muted-foreground font-normal">{unit}</span>}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      {chartData.length > 1 ? (
        <Tabs defaultValue="duration">
          <TabsList>
            <TabsTrigger value="duration">Duration</TabsTrigger>
            <TabsTrigger value="score">Score</TabsTrigger>
            <TabsTrigger value="hrv">HRV</TabsTrigger>
            <TabsTrigger value="stages">Stages</TabsTrigger>
          </TabsList>

          {[
            { key: "duration", label: "Sleep Duration (hours)", dataKey: "hours", unit: "hrs", color: "#8b5cf6", name: "Hours" },
            { key: "score", label: "Sleep Score", dataKey: "score", unit: "", color: "#10b981", name: "Score" },
            { key: "hrv", label: "HRV (ms)", dataKey: "hrv", unit: "ms", color: "#ef4444", name: "HRV" },
          ].map(({ key, label, dataKey, color, name }) => (
            <TabsContent key={key} value={key}>
              <div className="bg-card border border-border rounded-2xl p-5 mt-3">
                <h3 className="text-sm font-semibold text-foreground mb-4">{label}</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={35} />
                    <Tooltip content={<SleepTooltip />} />
                    <Line type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2} dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </TabsContent>
          ))}

          <TabsContent value="stages">
            <div className="bg-card border border-border rounded-2xl p-5 mt-3">
              <h3 className="text-sm font-semibold text-foreground mb-4">Sleep Stages (hours)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData.slice(-30)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={6} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={30} />
                  <Tooltip content={<SleepTooltip />} />
                  <Bar dataKey="deep" name="Deep" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="rem" name="REM" stackId="a" fill="#8b5cf6" />
                  <Bar dataKey="light" name="Light" stackId="a" fill="#64748b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 mt-3 justify-center">
                {[{ color: "#3b82f6", label: "Deep" }, { color: "#8b5cf6", label: "REM" }, { color: "#64748b", label: "Light" }].map(({ color, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
                    <span className="text-xs text-muted-foreground">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        !latest && (
          <div className="bg-card border border-dashed border-border rounded-2xl p-12 flex flex-col items-center text-center">
            <Moon className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No sleep data yet</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add your first sleep record
            </Button>
          </div>
        )
      )}

      {/* Table */}
      {records.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Total Sleep</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Deep</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground hidden sm:table-cell">REM</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground hidden md:table-cell">HRV</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Score</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b border-border/30 hover:bg-accent/30 transition-all">
                    <td className="py-3 px-5 text-sm text-foreground">{formatDate(r.date)}</td>
                    <td className="py-3 px-5 text-sm font-medium text-foreground">
                      {r.totalSleep ? formatMinutes(r.totalSleep) : "–"}
                    </td>
                    <td className="py-3 px-5 text-sm text-muted-foreground hidden sm:table-cell">
                      {r.deepSleep ? formatMinutes(r.deepSleep) : "–"}
                    </td>
                    <td className="py-3 px-5 text-sm text-muted-foreground hidden sm:table-cell">
                      {r.remSleep ? formatMinutes(r.remSleep) : "–"}
                    </td>
                    <td className="py-3 px-5 text-sm text-muted-foreground hidden md:table-cell">
                      {r.hrv ? `${r.hrv} ms` : "–"}
                    </td>
                    <td className="py-3 px-5">
                      {r.score ? (
                        <span className={`text-sm font-semibold ${r.score >= 80 ? "text-health-green" : r.score >= 60 ? "text-health-yellow" : "text-health-red"}`}>
                          {r.score}
                        </span>
                      ) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AddSleepDialog open={showAdd} onClose={() => setShowAdd(false)} />
    </div>
  );
}
