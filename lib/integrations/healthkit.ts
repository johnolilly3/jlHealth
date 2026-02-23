// Apple HealthKit XML export parser
// Users export via: iPhone Health app → Profile → Export All Health Data
// The export is a zip file containing export.xml

import { XMLParser } from "fast-xml-parser";

export interface HealthKitRecord {
  type: string;
  value: string;
  unit: string;
  startDate: string;
  endDate: string;
  sourceName: string;
}

export interface ParsedHealthKitData {
  bodyMetrics: Array<{
    date: Date;
    weight?: number;     // kg
  }>;
  sleepRecords: Array<{
    date: Date;
    startTime: Date;
    endTime: Date;
    value: string; // "Asleep", "InBed", "Awake"
  }>;
  activityRecords: Array<{
    date: Date;
    steps?: number;
    activeCalories?: number;
    heartRate?: number;
    hrv?: number;
  }>;
}

// Map HealthKit types to our fields
const HK_TYPES = {
  HKQuantityTypeIdentifierBodyMass: "weight",
  HKQuantityTypeIdentifierStepCount: "steps",
  HKQuantityTypeIdentifierActiveEnergyBurned: "activeCalories",
  HKQuantityTypeIdentifierHeartRate: "heartRate",
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: "hrv",
  HKCategoryTypeIdentifierSleepAnalysis: "sleep",
};

export function parseHealthKitXML(xmlContent: string): ParsedHealthKitData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    isArray: (name) => name === "Record",
  });

  const parsed = parser.parse(xmlContent);
  const records: HealthKitRecord[] = (parsed?.HealthData?.Record || []).map(
    (r: Record<string, string>) => ({
      type: r["@_type"],
      value: r["@_value"],
      unit: r["@_unit"],
      startDate: r["@_startDate"],
      endDate: r["@_endDate"],
      sourceName: r["@_sourceName"],
    })
  );

  const result: ParsedHealthKitData = {
    bodyMetrics: [],
    sleepRecords: [],
    activityRecords: [],
  };

  // Daily aggregation maps
  const dailySteps: Record<string, number> = {};
  const dailyCalories: Record<string, number> = {};
  const dailyHRV: Record<string, number[]> = {};

  for (const record of records) {
    const hkType = HK_TYPES[record.type as keyof typeof HK_TYPES];
    if (!hkType) continue;

    const startDate = new Date(record.startDate);
    const dateKey = startDate.toISOString().split("T")[0];

    switch (hkType) {
      case "weight": {
        // Convert to kg if needed
        let weightKg = parseFloat(record.value);
        if (record.unit === "lb") weightKg = weightKg / 2.20462;
        result.bodyMetrics.push({ date: startDate, weight: weightKg });
        break;
      }

      case "sleep": {
        result.sleepRecords.push({
          date: startDate,
          startTime: new Date(record.startDate),
          endTime: new Date(record.endDate),
          value: record.value,
        });
        break;
      }

      case "steps": {
        dailySteps[dateKey] = (dailySteps[dateKey] || 0) + parseFloat(record.value);
        break;
      }

      case "activeCalories": {
        dailyCalories[dateKey] = (dailyCalories[dateKey] || 0) + parseFloat(record.value);
        break;
      }

      case "hrv": {
        if (!dailyHRV[dateKey]) dailyHRV[dateKey] = [];
        dailyHRV[dateKey].push(parseFloat(record.value));
        break;
      }
    }
  }

  // Build daily activity records
  const allDates = new Set([
    ...Object.keys(dailySteps),
    ...Object.keys(dailyCalories),
    ...Object.keys(dailyHRV),
  ]);

  for (const dateKey of allDates) {
    const hrvValues = dailyHRV[dateKey];
    result.activityRecords.push({
      date: new Date(dateKey),
      steps: dailySteps[dateKey],
      activeCalories: dailyCalories[dateKey]
        ? Math.round(dailyCalories[dateKey])
        : undefined,
      hrv: hrvValues ? Math.round(hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length) : undefined,
    });
  }

  return result;
}

// Process sleep records into nightly summaries
export function aggregateSleepRecords(
  sleepRecords: ParsedHealthKitData["sleepRecords"]
): Array<{
  date: Date;
  bedtime: Date;
  wakeTime: Date;
  totalSleep: number;  // minutes
  inBed: number;       // minutes
}> {
  // Group by night (using start date of "InBed" records)
  const nights: Record<string, typeof sleepRecords> = {};

  for (const record of sleepRecords) {
    if (record.value === "HKCategoryValueSleepAnalysisInBed" || record.value === "InBed") {
      const dateKey = record.startTime.toISOString().split("T")[0];
      if (!nights[dateKey]) nights[dateKey] = [];
      nights[dateKey].push(record);
    }
  }

  const summaries = [];
  for (const [dateKey, records] of Object.entries(nights)) {
    if (records.length === 0) continue;
    const sorted = records.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    const bedtime = sorted[0].startTime;
    const wakeTime = sorted[sorted.length - 1].endTime;
    const inBedMs = sorted.reduce(
      (sum, r) => sum + (r.endTime.getTime() - r.startTime.getTime()),
      0
    );

    // Find corresponding asleep records for the same night
    const asleepRecords = sleepRecords.filter(
      (r) =>
        (r.value === "HKCategoryValueSleepAnalysisAsleep" || r.value === "Asleep") &&
        r.startTime >= bedtime &&
        r.endTime <= new Date(wakeTime.getTime() + 60 * 60 * 1000)
    );
    const sleepMs = asleepRecords.reduce(
      (sum, r) => sum + (r.endTime.getTime() - r.startTime.getTime()),
      0
    );

    summaries.push({
      date: new Date(dateKey),
      bedtime,
      wakeTime,
      totalSleep: Math.round(sleepMs / 60000) || Math.round(inBedMs * 0.85 / 60000),
      inBed: Math.round(inBedMs / 60000),
    });
  }

  return summaries;
}
