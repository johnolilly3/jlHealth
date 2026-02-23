"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import {
  Settings, Scale, Moon, Activity, Smartphone, CheckCircle2,
  XCircle, RefreshCw, Upload, Loader2, ExternalLink, Unlink,
  FileArchive, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface Props {
  withingsConnected: boolean;
  withingsLastSync: Date | null;
  ouraConnected: boolean;
  ouraLastSync: Date | null;
}

function IntegrationCard({
  title,
  description,
  icon: Icon,
  iconColor,
  connected,
  lastSync,
  onConnect,
  onDisconnect,
  onSync,
  syncing,
  docsUrl,
}: {
  title: string;
  description: string;
  icon: React.ElementType;
  iconColor: string;
  connected: boolean;
  lastSync?: Date | null;
  onConnect: () => void;
  onDisconnect?: () => void;
  onSync?: () => void;
  syncing?: boolean;
  docsUrl?: string;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`w-11 h-11 rounded-xl ${iconColor} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              {connected ? (
                <CheckCircle2 className="w-4 h-4 text-health-green" />
              ) : (
                <XCircle className="w-4 h-4 text-muted-foreground" />
              )}
            </div>
            <p className="text-xs text-muted-foreground">{description}</p>
            {connected && lastSync && (
              <p className="text-xs text-muted-foreground mt-1">
                Last synced: {formatDate(lastSync)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {connected ? (
            <>
              {onSync && (
                <Button variant="outline" size="sm" onClick={onSync} disabled={syncing}>
                  <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                </Button>
              )}
              {onDisconnect && (
                <Button variant="outline" size="sm" onClick={onDisconnect} className="text-destructive hover:text-destructive">
                  <Unlink className="w-4 h-4" />
                </Button>
              )}
            </>
          ) : (
            <Button size="sm" onClick={onConnect}>
              Connect
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function HealthKitImportSection() {
  const router = useRouter();
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ weight: number; sleep: number; activity: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleImport(file: File) {
    setImporting(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/integrations/healthkit/import", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).error || "Import failed");
      const data = await res.json();
      setResult(data);
      toast.success(`Imported ${data.weight + data.sleep + data.activity} records`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-start gap-4 mb-4">
        <div className="w-11 h-11 rounded-xl bg-health-red/10 text-health-red flex items-center justify-center flex-shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-0.5">Apple HealthKit</h3>
          <p className="text-xs text-muted-foreground">Import your exported health data from the iPhone Health app</p>
        </div>
      </div>

      <div className="bg-muted/30 rounded-xl p-3 mb-4">
        <p className="text-xs font-medium text-foreground mb-1">How to export from iPhone:</p>
        <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Open the <strong>Health</strong> app on your iPhone</li>
          <li>Tap your profile picture → <strong>Export All Health Data</strong></li>
          <li>Share the zip file to your computer</li>
          <li>Upload the <strong>export.xml</strong> file below (extract the zip first)</li>
        </ol>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImport(f);
        }}
      />

      {result ? (
        <div className="flex items-center gap-3 bg-health-green/10 border border-health-green/20 rounded-xl p-3">
          <CheckCircle2 className="w-5 h-5 text-health-green flex-shrink-0" />
          <div className="text-xs text-foreground">
            <p className="font-semibold">Import complete!</p>
            <p className="text-muted-foreground">
              {result.weight} weight entries · {result.sleep} sleep nights · {result.activity} activity days
            </p>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          onClick={() => fileRef.current?.click()}
          disabled={importing}
          className="w-full"
        >
          {importing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Importing…
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Upload export.xml
            </>
          )}
        </Button>
      )}
    </div>
  );
}

export default function SettingsView({
  withingsConnected,
  withingsLastSync,
  ouraConnected,
  ouraLastSync,
}: Props) {
  const router = useRouter();
  const [syncingWithings, setSyncingWithings] = useState(false);
  const [syncingOura, setSyncingOura] = useState(false);

  async function handleWithingsConnect() {
    const res = await fetch("/api/integrations/withings/auth");
    const { url } = await res.json();
    window.location.href = url;
  }

  async function handleWithingsSync() {
    setSyncingWithings(true);
    try {
      const res = await fetch("/api/integrations/withings/sync", { method: "POST" });
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      toast.success(`Synced ${data.synced} measurements`);
      router.refresh();
    } catch {
      toast.error("Withings sync failed");
    } finally {
      setSyncingWithings(false);
    }
  }

  async function handleWithingsDisconnect() {
    if (!confirm("Disconnect Withings? Your synced data will remain.")) return;
    await fetch("/api/integrations/withings/auth", { method: "DELETE" });
    router.refresh();
  }

  async function handleOuraConnect() {
    const res = await fetch("/api/integrations/oura/auth");
    const { url } = await res.json();
    window.location.href = url;
  }

  async function handleOuraSync() {
    setSyncingOura(true);
    try {
      const res = await fetch("/api/integrations/oura/sync", { method: "POST" });
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      toast.success(`Synced ${data.synced} sleep records`);
      router.refresh();
    } catch {
      toast.error("Oura sync failed");
    } finally {
      setSyncingOura(false);
    }
  }

  async function handleOuraDisconnect() {
    if (!confirm("Disconnect Oura? Your synced data will remain.")) return;
    await fetch("/api/integrations/oura/auth", { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your integrations and data sources</p>
      </div>

      {/* Integrations */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Connected Devices
        </h2>

        <IntegrationCard
          title="Withings"
          description="Smart scales — sync weight, body fat, muscle mass, and more"
          icon={Scale}
          iconColor="bg-health-blue/10 text-health-blue"
          connected={withingsConnected}
          lastSync={withingsLastSync}
          onConnect={handleWithingsConnect}
          onDisconnect={handleWithingsDisconnect}
          onSync={handleWithingsSync}
          syncing={syncingWithings}
          docsUrl="https://developer.withings.com"
        />

        <IntegrationCard
          title="Oura Ring"
          description="Sleep tracking, HRV, readiness score, and activity data"
          icon={Moon}
          iconColor="bg-health-purple/10 text-health-purple"
          connected={ouraConnected}
          lastSync={ouraLastSync}
          onConnect={handleOuraConnect}
          onDisconnect={handleOuraDisconnect}
          onSync={handleOuraSync}
          syncing={syncingOura}
        />

        <HealthKitImportSection />
      </section>

      <Separator />

      {/* Deployment info */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Setup Notes
        </h2>
        <div className="bg-card border border-border rounded-2xl p-4 space-y-3 text-xs text-muted-foreground">
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">Database:</strong> Set <code className="bg-muted px-1 rounded">DATABASE_URL</code> to your Neon or Supabase PostgreSQL connection string, then run <code className="bg-muted px-1 rounded">npm run db:push</code>.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">Auth:</strong> Set <code className="bg-muted px-1 rounded">ADMIN_EMAIL</code> and generate a bcrypt hash for <code className="bg-muted px-1 rounded">ADMIN_PASSWORD_HASH</code>.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">AI extraction:</strong> Set <code className="bg-muted px-1 rounded">ANTHROPIC_API_KEY</code> to enable automatic lab extraction.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">Withings:</strong> Register an app at <a href="https://developer.withings.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">developer.withings.com</a> and set <code className="bg-muted px-1 rounded">WITHINGS_CLIENT_ID</code> and <code className="bg-muted px-1 rounded">WITHINGS_CLIENT_SECRET</code>.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">Oura:</strong> Register at <a href="https://cloud.ouraring.com/oauth/applications" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">cloud.ouraring.com</a> and set <code className="bg-muted px-1 rounded">OURA_CLIENT_ID</code> and <code className="bg-muted px-1 rounded">OURA_CLIENT_SECRET</code>.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-foreground">Storage:</strong> Set <code className="bg-muted px-1 rounded">BLOB_READ_WRITE_TOKEN</code> from your Vercel Blob storage configuration.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
