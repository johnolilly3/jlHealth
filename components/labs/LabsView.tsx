"use client";

import { useState } from "react";
import { formatDate, getStatusBg, groupBy } from "@/lib/utils";
import { FlaskConical, Upload, ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import LabUploadDialog from "./LabUploadDialog";
import LabTrendChart from "./LabTrendChart";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

interface LabTest {
  id: string;
  name: string;
  value: number;
  unit: string;
  refMin?: number | null;
  refMax?: number | null;
  status: string;
  category?: string | null;
}

interface LabPanel {
  id: string;
  name: string;
  date: Date;
  labName?: string | null;
  notes?: string | null;
  tests: LabTest[];
  document?: { id: string; name: string; fileUrl: string } | null;
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "success" | "warning" | "danger" | "secondary"> = {
    normal: "success",
    low: "warning",
    high: "warning",
    critical: "danger",
  };
  return (
    <Badge variant={variants[status] || "secondary"} className="capitalize text-xs">
      {status}
    </Badge>
  );
}

function TestRow({ test, allPanels }: { test: LabTest; allPanels: LabPanel[] }) {
  const [showTrend, setShowTrend] = useState(false);

  // Build trend data for this test across all panels
  const trendData = allPanels
    .flatMap((p) => {
      const t = p.tests.find(
        (t) => t.name.toLowerCase() === test.name.toLowerCase()
      );
      return t ? [{ date: formatDate(p.date), value: t.value, refMin: t.refMin, refMax: t.refMax }] : [];
    })
    .reverse();

  return (
    <>
      <tr
        className="border-b border-border/50 hover:bg-accent/30 transition-all cursor-pointer"
        onClick={() => trendData.length > 1 && setShowTrend(!showTrend)}
      >
        <td className="py-3 px-4">
          <div className="flex items-center gap-2">
            {trendData.length > 1 && (
              <TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />
            )}
            <span className="text-sm font-medium text-foreground">{test.name}</span>
          </div>
        </td>
        <td className="py-3 px-4">
          <span className={`text-sm font-semibold ${test.status !== "normal" ? "text-health-yellow" : "text-foreground"}`}>
            {test.value} {test.unit}
          </span>
        </td>
        <td className="py-3 px-4 text-sm text-muted-foreground">
          {test.refMin != null || test.refMax != null
            ? `${test.refMin ?? "–"} – ${test.refMax ?? "–"}`
            : "–"}
        </td>
        <td className="py-3 px-4">
          <StatusBadge status={test.status} />
        </td>
      </tr>
      {showTrend && trendData.length > 1 && (
        <tr className="border-b border-border/50 bg-accent/20">
          <td colSpan={4} className="py-3 px-4">
            <LabTrendChart data={trendData} testName={test.name} unit={test.unit} />
          </td>
        </tr>
      )}
    </>
  );
}

function PanelCard({ panel, allPanels }: { panel: LabPanel; allPanels: LabPanel[] }) {
  const [expanded, setExpanded] = useState(false);
  const byCategory = groupBy(panel.tests, (t) => t.category || "Other");
  const flagged = panel.tests.filter((t) => t.status !== "normal");

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between p-5 hover:bg-accent/30 transition-all text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h3 className="text-base font-semibold text-foreground">{panel.name}</h3>
            {flagged.length > 0 ? (
              <Badge variant="warning">
                <AlertTriangle className="w-3 h-3 mr-1" />
                {flagged.length} flag{flagged.length !== 1 ? "s" : ""}
              </Badge>
            ) : (
              <Badge variant="success">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                All normal
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>{formatDate(panel.date)}</span>
            {panel.labName && <span>• {panel.labName}</span>}
            <span>• {panel.tests.length} tests</span>
          </div>
        </div>
        {expanded ? (
          <ChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-border">
          {Object.entries(byCategory).map(([category, tests]) => (
            <div key={category}>
              <div className="px-5 py-2 bg-muted/30">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide capitalize">
                  {category}
                </p>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left py-2 px-4 text-xs font-medium text-muted-foreground">Test</th>
                    <th className="text-left py-2 px-4 text-xs font-medium text-muted-foreground">Value</th>
                    <th className="text-left py-2 px-4 text-xs font-medium text-muted-foreground hidden sm:table-cell">Reference</th>
                    <th className="text-left py-2 px-4 text-xs font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((test) => (
                    <TestRow key={test.id} test={test} allPanels={allPanels} />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {panel.notes && (
            <div className="px-5 py-3 border-t border-border bg-muted/20">
              <p className="text-xs text-muted-foreground">{panel.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LabsView({ panels }: { panels: LabPanel[] }) {
  const [showUpload, setShowUpload] = useState(false);

  const totalAbnormal = panels.flatMap((p) => p.tests.filter((t) => t.status !== "normal")).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Lab Results</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {panels.length} panels • {totalAbnormal > 0 ? `${totalAbnormal} flagged values` : "All values normal"}
          </p>
        </div>
        <Button onClick={() => setShowUpload(true)} className="flex-shrink-0">
          <Upload className="w-4 h-4 mr-2" />
          Upload Report
        </Button>
      </div>

      {/* Panels */}
      {panels.length > 0 ? (
        <div className="space-y-3">
          {panels.map((panel) => (
            <PanelCard key={panel.id} panel={panel} allPanels={panels} />
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border border-dashed rounded-2xl p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <FlaskConical className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">No lab results yet</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-sm">
            Upload a PDF or photo of your lab report and Claude will automatically extract all your values.
          </p>
          <Button onClick={() => setShowUpload(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Upload Your First Report
          </Button>
        </div>
      )}

      <LabUploadDialog open={showUpload} onClose={() => setShowUpload(false)} />
    </div>
  );
}
