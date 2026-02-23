"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload, FileText, Loader2, Sparkles, CheckCircle2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Step = "upload" | "extracting" | "done";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function LabUploadDialog({ open, onClose }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [extractedCount, setExtractedCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleClose() {
    setStep("upload");
    setFile(null);
    onClose();
  }

  function handleFile(f: File) {
    if (f.size > 20 * 1024 * 1024) {
      toast.error("File too large. Max 20MB.");
      return;
    }
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(f.type)) {
      toast.error("Unsupported file type. Use PDF, JPG, PNG, or WEBP.");
      return;
    }
    setFile(f);
  }

  async function handleUpload() {
    if (!file) return;
    setStep("extracting");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/documents/extract", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Upload failed");
      }

      const result = await response.json();
      setExtractedCount(result.testsExtracted || 0);
      setStep("done");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to process document");
      setStep("upload");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Lab Report</DialogTitle>
          <DialogDescription>
            Upload a PDF or photo — Claude will automatically extract all lab values.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4 mt-2">
            {/* Drop zone */}
            <div
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                dragOver
                  ? "border-primary bg-primary/5"
                  : file
                  ? "border-primary/50 bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-accent/30"
              }`}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files[0];
                if (f) handleFile(f);
              }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <FileText className="w-10 h-10 text-primary" />
                  <p className="text-sm font-medium text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(1)} MB
                  </p>
                  <button
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                    className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-10 h-10 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">Drop file here or click to browse</p>
                  <p className="text-xs text-muted-foreground">PDF, JPG, PNG, WEBP · Max 20MB</p>
                </div>
              )}
            </div>

            {/* AI extraction note */}
            <div className="flex items-start gap-3 bg-primary/5 border border-primary/20 rounded-xl p-3">
              <Sparkles className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                Claude AI will automatically extract test names, values, units, and reference ranges from your report.
              </p>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleUpload} disabled={!file}>
                <Sparkles className="w-4 h-4 mr-2" />
                Extract with AI
              </Button>
            </div>
          </div>
        )}

        {step === "extracting" && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-primary" />
              </div>
              <Loader2 className="w-5 h-5 text-primary animate-spin absolute -top-1 -right-1" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-foreground">Analyzing your lab report…</p>
              <p className="text-xs text-muted-foreground mt-1">
                Claude is extracting your test results
              </p>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center justify-center py-6 gap-4">
            <div className="w-16 h-16 rounded-2xl bg-health-green/10 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-health-green" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-foreground">Extraction complete!</p>
              <p className="text-xs text-muted-foreground mt-1">
                {extractedCount} test{extractedCount !== 1 ? "s" : ""} extracted from your report
              </p>
            </div>
            <Button onClick={handleClose}>View Results</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
