# Health Dashboard — Setup Guide

## Quick Start

### 1. Copy environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and fill in all values (see below).

### 2. Set up the database

Create a free PostgreSQL database at [neon.tech](https://neon.tech) or [supabase.com](https://supabase.com).
Copy the connection string to `DATABASE_URL`.

Then push the schema:

```bash
npm run db:push
```

### 3. Set up authentication

Generate a NextAuth secret:

```bash
openssl rand -base64 32
```

Set `NEXTAUTH_SECRET` to the output.

Set `ADMIN_EMAIL` to your email.

Generate a bcrypt password hash:

```bash
node -e "const b=require('bcryptjs'); console.log(b.hashSync('your-password', 10))"
```

Set `ADMIN_PASSWORD_HASH` to the output.

### 4. Anthropic API (AI lab extraction)

Get an API key from [console.anthropic.com](https://console.anthropic.com).
Set `ANTHROPIC_API_KEY`.

### 5. Vercel Blob (document storage)

Deploy to Vercel and add Vercel Blob storage. Copy the `BLOB_READ_WRITE_TOKEN` from the dashboard.

### 6. Withings (optional)

1. Register at [developer.withings.com](https://developer.withings.com)
2. Create an app with callback URL: `https://your-domain.com/api/integrations/withings/callback`
3. Set `WITHINGS_CLIENT_ID`, `WITHINGS_CLIENT_SECRET`, and `WITHINGS_REDIRECT_URI`

### 7. Oura Ring (optional)

1. Register at [cloud.ouraring.com/oauth/applications](https://cloud.ouraring.com/oauth/applications)
2. Set callback URL: `https://your-domain.com/api/integrations/oura/callback`
3. Set `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET`, and `OURA_REDIRECT_URI`

### 8. HealthKit (iOS Health app)

No API keys needed. Export from your iPhone:
- Open **Health** app → profile picture → **Export All Health Data**
- Extract the zip and upload `export.xml` in the Settings page

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

```bash
vercel deploy --prod
```

Make sure all environment variables are set in the Vercel dashboard.
