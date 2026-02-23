"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import {
  FileText, Upload, ExternalLink, Sparkles, Loader2, CheckCircle2,
  AlertCircle, File, ImageIcon, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Doc {
  id: string;
  name: string;
  type: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  aiExtracted: boolean;
  date: Date;
  notes?: string | null;
  labPanels: Array<{ id: string; name: string; tests: Array<{ id: string }> }>;
}

function FileIcon({ mimeType }: { mimeType?: string | null }) {
  if (!mimeType) return <FileText className="w-5 h-5" />;
  if (mimeType === "application/pdf") return <FileText className="w-5 h-5" />;
  if (mimeType.startsWith("image/")) return <ImageIcon className="w-5 h-5" />;
  return <File className="w-5 h-5" />;
}

function formatSize(bytes?: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function DocumentsView({ documents }: { documents: Doc[] }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleUpload(file: File) {
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File too large. Max 20MB.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/documents", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Upload failed");
      toast.success("Document uploaded!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleExtract(docId: string) {
    setExtractingId(docId);
    try {
      const res = await fetch(`/api/documents/extract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Extraction failed");
      const data = await res.json();
      toast.success(`Extracted ${data.testsExtracted} lab values`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setExtractingId(null);
    }
  }

  async function handleDelete(docId: string) {
    if (!confirm("Delete this document?")) return;
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Document deleted");
      router.refresh();
    } catch {
      toast.error("Failed to delete");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Documents</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {documents.length} document{documents.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Upload zone */}
      <div
        className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
          dragOver
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 hover:bg-accent/20"
        } ${uploading ? "opacity-50 pointer-events-none" : ""}`}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files[0];
          if (f) handleUpload(f);
        }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = ".pdf,image/*";
          input.onchange = (e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) handleUpload(f);
          };
          input.click();
        }}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">Uploading…</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="w-8 h-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">Drop a file or click to upload</p>
            <p className="text-xs text-muted-foreground">PDF, JPG, PNG · Max 20MB</p>
          </div>
        )}
      </div>

      {/* Documents list */}
      {documents.length > 0 ? (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4"
            >
              {/* Icon */}
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary">
                <FileIcon mimeType={doc.mimeType} />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <p className="text-sm font-medium text-foreground truncate">{doc.name}</p>
                  {doc.aiExtracted ? (
                    <Badge variant="success">
                      <Sparkles className="w-3 h-3 mr-1" />
                      Extracted
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Not extracted</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatDate(doc.date)}</span>
                  {formatSize(doc.fileSize) && <span>• {formatSize(doc.fileSize)}</span>}
                  {doc.labPanels.length > 0 && (
                    <span>
                      • {doc.labPanels.reduce((s, p) => s + p.tests.length, 0)} tests extracted
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {!doc.aiExtracted && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExtract(doc.id)}
                    disabled={extractingId === doc.id}
                  >
                    {extractingId === doc.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 mr-1" />
                    )}
                    {extractingId === doc.id ? "Extracting…" : "Extract"}
                  </Button>
                )}
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg hover:bg-accent transition-all text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => handleDelete(doc.id)}
                  className="p-2 rounded-lg hover:bg-destructive/10 transition-all text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-dashed border-border rounded-2xl p-12 flex flex-col items-center text-center">
          <FileText className="w-10 h-10 text-muted-foreground/40 mb-3" />
          <p className="text-base font-semibold text-foreground mb-1">No documents yet</p>
          <p className="text-sm text-muted-foreground max-w-xs">
            Upload lab reports, sleep studies, or other health documents. Claude will extract the data automatically.
          </p>
        </div>
      )}
    </div>
  );
}
