import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateShort(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatWeight(kg: number, unit: "kg" | "lbs" = "lbs"): string {
  if (unit === "lbs") {
    return `${(kg * 2.20462).toFixed(1)} lbs`;
  }
  return `${kg.toFixed(1)} kg`;
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 100) / 100;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getLabStatus(
  value: number,
  refMin?: number | null,
  refMax?: number | null
): "normal" | "low" | "high" | "critical" {
  if (refMin == null && refMax == null) return "normal";
  if (refMin != null && value < refMin * 0.8) return "critical";
  if (refMax != null && value > refMax * 1.2) return "critical";
  if (refMin != null && value < refMin) return "low";
  if (refMax != null && value > refMax) return "high";
  return "normal";
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "normal":
      return "text-health-green";
    case "low":
      return "text-health-yellow";
    case "high":
      return "text-health-yellow";
    case "critical":
      return "text-health-red";
    default:
      return "text-muted-foreground";
  }
}

export function getStatusBg(status: string): string {
  switch (status) {
    case "normal":
      return "bg-health-green/10 text-health-green border-health-green/20";
    case "low":
      return "bg-health-yellow/10 text-health-yellow border-health-yellow/20";
    case "high":
      return "bg-health-yellow/10 text-health-yellow border-health-yellow/20";
    case "critical":
      return "bg-health-red/10 text-health-red border-health-red/20";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function groupBy<T>(arr: T[], key: (item: T) => string): Record<string, T[]> {
  return arr.reduce(
    (groups, item) => {
      const k = key(item);
      groups[k] = [...(groups[k] || []), item];
      return groups;
    },
    {} as Record<string, T[]>
  );
}
