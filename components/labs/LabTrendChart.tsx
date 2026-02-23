"use client";

import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ReferenceLine, CartesianGrid,
} from "recharts";

interface TrendPoint {
  date: string;
  value: number;
  refMin?: number | null;
  refMax?: number | null;
}

interface Props {
  data: TrendPoint[];
  testName: string;
  unit: string;
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-xl">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        <p className="text-sm font-semibold text-foreground">{payload[0].value}</p>
      </div>
    );
  }
  return null;
};

export default function LabTrendChart({ data, testName, unit }: Props) {
  const refMin = data[data.length - 1]?.refMin;
  const refMax = data[data.length - 1]?.refMax;

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min) * 0.2 || 5;

  return (
    <div className="py-2">
      <p className="text-xs text-muted-foreground mb-2 font-medium">{testName} trend ({unit})</p>
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(217.2 32.6% 16%)" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            domain={[
              Math.min(min - padding, refMin ?? Infinity),
              Math.max(max + padding, refMax ?? -Infinity),
            ]}
          />
          <Tooltip content={<CustomTooltip />} />
          {refMin != null && (
            <ReferenceLine y={refMin} stroke="#f59e0b" strokeDasharray="4 4" strokeWidth={1} />
          )}
          {refMax != null && (
            <ReferenceLine y={refMax} stroke="#f59e0b" strokeDasharray="4 4" strokeWidth={1} />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke="#10b981"
            strokeWidth={2}
            dot={{ fill: "#10b981", r: 3 }}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
