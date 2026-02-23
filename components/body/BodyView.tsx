"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDate, formatDateShort, kgToLbs } from "@/lib/utils";
import { Scale, Plus, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ReferenceLine, Area, AreaChart,
} from "recharts";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface BodyMetric {
  id: string;
  date: Date;
  weight?: number | null;
  bmi?: number | null;
  fatMass?: number | null;
  fatPercent?: number | null;
  muscleMass?: number | null;
  boneMass?: number | null;
  waterPercent?: number | null;
  visceralFat?: number | null;
  source: string;
}

interface Props {
  metrics: BodyMetric[];
  withingsConnected: boolean;
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color: string; unit?: string }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-xl">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        {payload.map((p, i) => p.value != null && (
          <p key={i} className="text-sm font-semibold" style={{ color: p.color }}>
            {p.value} {p.unit || ""}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

function AddMetricDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    weight: "",
    fatPercent: "",
    muscleMass: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        date: form.date,
        source: "manual",
      };
      // Convert lbs to kg
      if (form.weight) body.weight = parseFloat(form.weight) / 2.20462;
      if (form.fatPercent) body.fatPercent = parseFloat(form.fatPercent);
      if (form.muscleMass) body.muscleMass = parseFloat(form.muscleMass) / 2.20462;

      const res = await fetch("/api/body", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast.success("Metric saved!");
      router.refresh();
      onClose();
    } catch {
      toast.error("Failed to save metric");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Body Metric</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div>
            <label className="text-sm font-medium text-muted-foreground block mb-1.5">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-xl text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground block mb-1.5">Weight (lbs)</label>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 185.5"
              value={form.weight}
              onChange={(e) => setForm({ ...form, weight: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-xl text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground block mb-1.5">Body Fat (%)</label>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 18.5"
              value={form.fatPercent}
              onChange={(e) => setForm({ ...form, fatPercent: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-xl text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function BodyView({ metrics, withingsConnected }: Props) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const chartData = [...metrics].reverse().map((m) => ({
    date: formatDateShort(m.date),
    weight: m.weight ? Math.round(kgToLbs(m.weight) * 10) / 10 : null,
    fatPct: m.fatPercent ? Math.round(m.fatPercent * 10) / 10 : null,
    muscleMass: m.muscleMass ? Math.round(kgToLbs(m.muscleMass) * 10) / 10 : null,
  }));

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/integrations/withings/sync", { method: "POST" });
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      toast.success(`Synced ${data.synced} measurements`);
      router.refresh();
    } catch {
      toast.error("Failed to sync Withings data");
    } finally {
      setSyncing(false);
    }
  }

  const latest = metrics[0];
  const prev = metrics[1];

  function weightDiff() {
    if (!latest?.weight || !prev?.weight) return null;
    const diff = kgToLbs(latest.weight) - kgToLbs(prev.weight);
    return Math.round(diff * 10) / 10;
  }
  const diff = weightDiff();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Body Metrics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {metrics.length} measurements tracked
          </p>
        </div>
        <div className="flex gap-2">
          {withingsConnected && (
            <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing}>
              <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
              Sync Withings
            </Button>
          )}
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Entry
          </Button>
        </div>
      </div>

      {/* Latest stats */}
      {latest && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Weight", value: latest.weight ? `${kgToLbs(latest.weight).toFixed(1)}` : "–", unit: "lbs" },
            { label: "Body Fat", value: latest.fatPercent ? `${latest.fatPercent.toFixed(1)}` : "–", unit: "%" },
            { label: "Muscle Mass", value: latest.muscleMass ? `${kgToLbs(latest.muscleMass).toFixed(1)}` : "–", unit: "lbs" },
            { label: "BMI", value: latest.bmi ? `${latest.bmi.toFixed(1)}` : "–", unit: "" },
          ].map(({ label, value, unit }) => (
            <div key={label} className="bg-card border border-border rounded-2xl p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-foreground">{value}</span>
                {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
              </div>
              {label === "Weight" && diff != null && (
                <div className={`flex items-center gap-1 mt-1 text-xs ${diff < 0 ? "text-health-green" : diff > 0 ? "text-health-yellow" : "text-muted-foreground"}`}>
                  {diff < 0 ? <TrendingDown className="w-3 h-3" /> : diff > 0 ? <TrendingUp className="w-3 h-3" /> : null}
                  <span>{diff > 0 ? "+" : ""}{diff} lbs vs prior</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      {chartData.length > 1 ? (
        <Tabs defaultValue="weight">
          <TabsList>
            <TabsTrigger value="weight">Weight</TabsTrigger>
            <TabsTrigger value="fatpct">Body Fat %</TabsTrigger>
            <TabsTrigger value="muscle">Muscle Mass</TabsTrigger>
          </TabsList>

          <TabsContent value="weight">
            <div className="bg-card border border-border rounded-2xl p-5 mt-3">
              <h3 className="text-sm font-semibold text-foreground mb-4">Weight (lbs)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={50} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="weight" name="lbs" stroke="#3b82f6" fill="url(#weightGrad)" strokeWidth={2} dot={false} connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

          <TabsContent value="fatpct">
            <div className="bg-card border border-border rounded-2xl p-5 mt-3">
              <h3 className="text-sm font-semibold text-foreground mb-4">Body Fat %</h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="fatGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={35} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="fatPct" name="%" stroke="#f59e0b" fill="url(#fatGrad)" strokeWidth={2} dot={false} connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

          <TabsContent value="muscle">
            <div className="bg-card border border-border rounded-2xl p-5 mt-3">
              <h3 className="text-sm font-semibold text-foreground mb-4">Muscle Mass (lbs)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="muscleGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={50} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="muscleMass" name="lbs" stroke="#10b981" fill="url(#muscleGrad)" strokeWidth={2} dot={false} connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        !latest && (
          <div className="bg-card border border-dashed border-border rounded-2xl p-12 flex flex-col items-center text-center">
            <Scale className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No body metrics yet</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add your first measurement
            </Button>
          </div>
        )
      )}

      {/* History table */}
      {metrics.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Weight</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Body Fat</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground hidden md:table-cell">Muscle</th>
                  <th className="text-left py-3 px-5 text-xs font-medium text-muted-foreground">Source</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.id} className="border-b border-border/30 hover:bg-accent/30 transition-all">
                    <td className="py-3 px-5 text-sm text-foreground">{formatDate(m.date)}</td>
                    <td className="py-3 px-5 text-sm font-medium text-foreground">
                      {m.weight ? `${kgToLbs(m.weight).toFixed(1)} lbs` : "–"}
                    </td>
                    <td className="py-3 px-5 text-sm text-muted-foreground hidden sm:table-cell">
                      {m.fatPercent ? `${m.fatPercent.toFixed(1)}%` : "–"}
                    </td>
                    <td className="py-3 px-5 text-sm text-muted-foreground hidden md:table-cell">
                      {m.muscleMass ? `${kgToLbs(m.muscleMass).toFixed(1)} lbs` : "–"}
                    </td>
                    <td className="py-3 px-5">
                      <span className="text-xs capitalize text-muted-foreground bg-muted rounded-md px-2 py-0.5">
                        {m.source}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AddMetricDialog open={showAdd} onClose={() => setShowAdd(false)} />
    </div>
  );
}
