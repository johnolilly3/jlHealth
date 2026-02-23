// Withings API integration
// Docs: https://developer.withings.com/api-reference

const WITHINGS_AUTH_URL = "https://account.withings.com/oauth2_user/authorize2";
const WITHINGS_TOKEN_URL = "https://wbsapi.withings.net/v2/oauth2";
const WITHINGS_API_URL = "https://wbsapi.withings.net";

export interface WithingsTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  userId: string;
}

export function getWithingsAuthUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.WITHINGS_CLIENT_ID!,
    redirect_uri: process.env.WITHINGS_REDIRECT_URI!,
    scope: "user.metrics",
    state,
  });
  return `${WITHINGS_AUTH_URL}?${params.toString()}`;
}

export async function exchangeWithingsCode(code: string): Promise<WithingsTokens> {
  const params = new URLSearchParams({
    action: "requesttoken",
    grant_type: "authorization_code",
    client_id: process.env.WITHINGS_CLIENT_ID!,
    client_secret: process.env.WITHINGS_CLIENT_SECRET!,
    code,
    redirect_uri: process.env.WITHINGS_REDIRECT_URI!,
  });

  const response = await fetch(WITHINGS_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const data = await response.json();
  if (data.status !== 0) {
    throw new Error(`Withings token error: ${data.error}`);
  }

  return {
    accessToken: data.body.access_token,
    refreshToken: data.body.refresh_token,
    expiresAt: new Date(Date.now() + data.body.expires_in * 1000),
    userId: data.body.userid,
  };
}

export async function refreshWithingsToken(refreshToken: string): Promise<WithingsTokens> {
  const params = new URLSearchParams({
    action: "requesttoken",
    grant_type: "refresh_token",
    client_id: process.env.WITHINGS_CLIENT_ID!,
    client_secret: process.env.WITHINGS_CLIENT_SECRET!,
    refresh_token: refreshToken,
  });

  const response = await fetch(WITHINGS_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const data = await response.json();
  if (data.status !== 0) {
    throw new Error(`Withings token refresh error: ${data.error}`);
  }

  return {
    accessToken: data.body.access_token,
    refreshToken: data.body.refresh_token,
    expiresAt: new Date(Date.now() + data.body.expires_in * 1000),
    userId: data.body.userid,
  };
}

// Withings measure types
const MEASURE_TYPES = {
  1: "weight",       // kg
  6: "fatMass",      // kg
  8: "fatPercent",   // %
  76: "muscleMass",  // kg
  77: "waterPercent",// %
  88: "boneMass",    // kg
  170: "visceralFat",// no unit (score)
};

export interface WithingsBodyMetric {
  date: Date;
  weight?: number;
  bmi?: number;
  fatMass?: number;
  fatPercent?: number;
  muscleMass?: number;
  boneMass?: number;
  waterPercent?: number;
  visceralFat?: number;
}

export async function fetchWithingsBodyMetrics(
  accessToken: string,
  startDate: Date,
  endDate: Date = new Date()
): Promise<WithingsBodyMetric[]> {
  const params = new URLSearchParams({
    action: "getmeas",
    meastypes: Object.keys(MEASURE_TYPES).join(","),
    category: "1",
    startdate: Math.floor(startDate.getTime() / 1000).toString(),
    enddate: Math.floor(endDate.getTime() / 1000).toString(),
  });

  const response = await fetch(`${WITHINGS_API_URL}/measure?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await response.json();
  if (data.status !== 0) {
    throw new Error(`Withings API error: ${data.error}`);
  }

  // Group measurements by date
  const byDate: Record<string, WithingsBodyMetric> = {};

  for (const group of data.body.measuregrps) {
    const dateKey = new Date(group.date * 1000).toDateString();
    if (!byDate[dateKey]) {
      byDate[dateKey] = { date: new Date(group.date * 1000) };
    }

    for (const measure of group.measures) {
      const value = measure.value * Math.pow(10, measure.unit);
      const field = MEASURE_TYPES[measure.type as keyof typeof MEASURE_TYPES];
      if (field) {
        (byDate[dateKey] as Record<string, unknown>)[field] = value;
      }
    }
  }

  return Object.values(byDate).sort((a, b) => a.date.getTime() - b.date.getTime());
}
