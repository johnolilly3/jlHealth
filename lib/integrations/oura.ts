// Oura Ring API integration
// Docs: https://cloud.ouraring.com/v2/docs

const OURA_AUTH_URL = "https://cloud.ouraring.com/oauth/authorize";
const OURA_TOKEN_URL = "https://api.ouraring.com/oauth/token";
const OURA_API_URL = "https://api.ouraring.com/v2/usercollection";

export interface OuraTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  tokenType: string;
}

export function getOuraAuthUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.OURA_CLIENT_ID!,
    redirect_uri: process.env.OURA_REDIRECT_URI!,
    scope: "daily heartrate personal session spo2 workout",
    state,
  });
  return `${OURA_AUTH_URL}?${params.toString()}`;
}

export async function exchangeOuraCode(code: string): Promise<OuraTokens> {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.OURA_REDIRECT_URI!,
  });

  const credentials = Buffer.from(
    `${process.env.OURA_CLIENT_ID}:${process.env.OURA_CLIENT_SECRET}`
  ).toString("base64");

  const response = await fetch(OURA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: params.toString(),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Oura token error: ${JSON.stringify(data)}`);
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000),
    tokenType: data.token_type,
  };
}

export async function refreshOuraToken(refreshToken: string): Promise<OuraTokens> {
  const params = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const credentials = Buffer.from(
    `${process.env.OURA_CLIENT_ID}:${process.env.OURA_CLIENT_SECRET}`
  ).toString("base64");

  const response = await fetch(OURA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: params.toString(),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Oura token refresh error: ${JSON.stringify(data)}`);
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000),
    tokenType: data.token_type,
  };
}

export interface OuraSleepData {
  date: string;
  bedtime_start: string;
  bedtime_end: string;
  total_sleep_duration: number; // seconds
  rem_sleep_duration: number;
  deep_sleep_duration: number;
  light_sleep_duration: number;
  awake_time: number;
  efficiency: number;
  average_heart_rate: number;
  lowest_heart_rate: number;
  average_hrv: number;
  respiratory_rate: number;
  score?: number;
}

export interface OuraDailyActivity {
  day: string;
  steps: number;
  active_calories: number;
  total_calories: number;
  score?: number;
}

export interface OuraDailyReadiness {
  day: string;
  score: number;
  hrv_balance_score: number;
  resting_heart_rate: number;
  temperature_deviation: number;
}

export async function fetchOuraSleep(
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<OuraSleepData[]> {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
  const response = await fetch(`${OURA_API_URL}/sleep?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) throw new Error(`Oura sleep API error: ${response.status}`);
  const data = await response.json();
  return data.data || [];
}

export async function fetchOuraDailyActivity(
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<OuraDailyActivity[]> {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
  const response = await fetch(`${OURA_API_URL}/daily_activity?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) throw new Error(`Oura activity API error: ${response.status}`);
  const data = await response.json();
  return data.data || [];
}

export async function fetchOuraReadiness(
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<OuraDailyReadiness[]> {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
  const response = await fetch(`${OURA_API_URL}/daily_readiness?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) throw new Error(`Oura readiness API error: ${response.status}`);
  const data = await response.json();
  return data.data || [];
}
