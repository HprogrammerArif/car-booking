"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { put } from "@vercel/blob/client";
import { Camera, FileText, ImageUp, Loader2, RefreshCw, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  contentTypesFor, DOCUMENTS, documentPathname, MAX_UPLOAD_BYTES, type DocumentFolder, type DocumentType,
} from "@/lib/onboarding/files";
import { cleanDocumentPhoto } from "@/lib/photo-shrink";
import { cn } from "@/lib/utils";

/** An uploaded file: where it is in storage, and how to show it. */
export type UploadedFile = { storageKey: string; fileName: string; isImage: boolean; previewUrl: string };

/**
 * Asks our server for a short-lived permission to upload one file to the private Blob store.
 * Done by hand rather than with Blob's `upload()`, which drops the server's reply and shows
 * "Failed to retrieve the client token"; this way the driver or company sees the real reason.
 */
async function uploadToken(pathname: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname, clientPayload: null, multipart: false } }),
    });
  } catch {
    throw new Error("The upload couldn't start. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => ({}))) as { clientToken?: string; error?: string };
  if (!res.ok || !body.clientToken) throw new Error(body.error || "The upload couldn't start. Try again.");
  return body.clientToken;
}

/**
 * Uploads a registration document straight to the private Blob store and
 * reports its storage key. The selfie can be taken with the camera or picked
 * from the device; other documents can be an image or a PDF.
 */
export function DocumentUpload({ id, folder, type, value, onChange, invalid, selfieHint }: {
  id: string;
  /** The driver's or company's own folder, e.g. `drivers/{driverId}`. */
  folder: DocumentFolder;
  type: DocumentType;
  /** Selfie only: what it's compared with. */
  selfieHint?: string;
  value?: UploadedFile;
  onChange: (file: UploadedFile) => void;
  invalid?: boolean;
}) {
  const info = DOCUMENTS[type];
  const selfie = !!info.camera;
  const allowed = contentTypesFor(type);
  const accept = allowed.join(",");
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  async function send(picked: File) {
    setError(undefined);
    if (!allowed.includes(picked.type)) return setError(info.imageOnly ? "Use a JPG, PNG, WebP or HEIC photo." : "Use a PDF, or a JPG, PNG, WebP or HEIC photo.");
    setProgress(0);
    try {
      // Strip location data and convert HEIC before anything leaves the device.
      const file = await cleanDocumentPhoto(picked);
      if (file.size > MAX_UPLOAD_BYTES) throw new Error("That file is over 10 MB. Try a smaller one.");
      const pathname = documentPathname(folder, type, file.name);
      const token = await uploadToken(pathname);
      const blob = await put(pathname, file, {
        access: "private",
        token,
        contentType: file.type,
        onUploadProgress: ({ percentage }) => setProgress(percentage),
      });
      onChange({ storageKey: blob.pathname, fileName: file.name, isImage: file.type.startsWith("image/"), previewUrl: URL.createObjectURL(file) });
    } catch (e) {
      setError(e instanceof Error && e.message ? cleanError(e.message) : "The upload failed. Check your connection and try again.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  const uploading = progress !== null;

  return (
    <div className="space-y-2">
      <input
        ref={input} id={id} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); }}
      />

      <div
        onDragOver={(e) => { if (!selfie) { e.preventDefault(); setDragging(true); } }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f && !selfie) void send(f); }}
        className={cn(
          "rounded-2xl border border-dashed p-5 transition-colors",
          dragging && "border-primary bg-primary/5",
          invalid && !value && "border-destructive",
        )}
      >
        {uploading ? (
          <div role="status" className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="size-6 animate-spin" />
            Uploading… {Math.round(progress)}%
            <span className="h-1 w-48 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} /></span>
          </div>
        ) : value ? (
          <div className="flex items-center gap-4">
            {value.isImage
              // eslint-disable-next-line @next/next/no-img-element -- a local or private preview, not an optimisable image
              ? <img src={value.previewUrl} alt={`Your ${info.label}`} className={cn("size-20 shrink-0 border object-cover", selfie ? "rounded-full" : "rounded-lg")} />
              : <span className="grid size-20 shrink-0 place-items-center rounded-lg border bg-muted"><FileText aria-hidden className="size-8 text-muted-foreground" /></span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{value.fileName}</p>
              <p className="text-xs text-muted-foreground">Uploaded. You can replace it before continuing.</p>
              <a href={value.previewUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-ink hover:underline">View</a>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              {selfie && <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setCameraOpen(true)}><Camera className="size-4" />Retake</Button>}
              <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => input.current?.click()}><RefreshCw className="size-4" />Replace</Button>
            </div>
          </div>
        ) : selfie ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-muted"><Camera aria-hidden className="size-7 text-muted-foreground" /></span>
            <p className="max-w-xs text-sm text-muted-foreground">A clear photo of your face, looking at the camera, with no hat or sunglasses. {selfieHint ?? "We compare it with your ID."}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" className="rounded-full" onClick={() => setCameraOpen(true)}><Camera className="size-4" />Take a photo</Button>
              <Button type="button" variant="outline" className="rounded-full" onClick={() => input.current?.click()}><ImageUp className="size-4" />Upload a photo</Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-3 rounded-xl py-6 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <span className="grid size-14 place-items-center rounded-full bg-muted"><UploadCloud aria-hidden className="size-6 text-muted-foreground" /></span>
            <span className="text-sm font-medium">{info.prompt} <span className="text-brand-ink underline underline-offset-4">choose a file</span></span>
            <span className="text-xs text-muted-foreground">{info.imageOnly ? "JPG, PNG or HEIC" : "PDF, JPG, PNG or HEIC"}, up to 10 MB</span>
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}

      {selfie && (
        <CameraDialog
          open={cameraOpen}
          onOpenChange={setCameraOpen}
          onCapture={(file) => { setCameraOpen(false); void send(file); }}
          onUnavailable={() => { setCameraOpen(false); setError("We couldn't open your camera. Allow camera access, or upload a photo instead."); }}
        />
      )}
    </div>
  );
}

/** Strips the Blob SDK's prefix from errors our upload route sends back. */
function cleanError(message: string) {
  return message.replace(/^Vercel Blob:\s*/i, "").replace(/^Failed to\s.*?:\s*/i, "") || "The upload failed. Try again.";
}

/** The front camera in a dialog: preview, take the photo, then use it or retake. */
function CameraDialog({ open, onOpenChange, onCapture, onUnavailable }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: (file: File) => void;
  onUnavailable: () => void;
}) {
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [shot, setShot] = useState<{ file: File; url: string } | null>(null);
  const [starting, setStarting] = useState(true);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  // Start the camera when the dialog (and its video) mounts; stop it when it closes.
  const attach = useCallback((el: HTMLVideoElement | null) => {
    video.current = el;
    if (!el || stream.current) return;
    if (!navigator.mediaDevices?.getUserMedia) return onUnavailable();
    setStarting(true);
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((s) => {
        // Closed while the browser was asking for permission: let the camera go.
        if (!video.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        video.current.srcObject = s;
        void video.current.play().catch(() => undefined);
        setStarting(false);
      })
      .catch(() => { stop(); onUnavailable(); });
  }, [onUnavailable, stop]);

  // Let the camera go whenever the dialog closes, however it closes.
  function close(next: boolean) {
    if (!next) { stop(); setShot(null); }
    onOpenChange(next);
  }
  useEffect(() => stop, [stop]);

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d")!;
    // Mirror it back so the saved photo isn't flipped like the preview.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    canvas.toBlob((b) => {
      if (!b) return;
      const file = new File([b], "selfie.jpg", { type: "image/jpeg" });
      setShot({ file, url: URL.createObjectURL(file) });
    }, "image/jpeg", 0.9);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Take a selfie</DialogTitle>
        <DialogDescription>Face the camera in good light, with no hat or sunglasses.</DialogDescription>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
          {/* The preview is mirrored, like a mirror, which is what people expect. */}
          <video ref={attach} playsInline muted className={cn("size-full -scale-x-100 object-cover", shot && "hidden")} />
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the captured photo */}
          {shot && <img src={shot.url} alt="Your selfie" className="size-full object-cover" />}
          {starting && !shot && <div className="absolute inset-0 grid place-items-center text-sm text-white/80"><Loader2 aria-hidden className="size-6 animate-spin" /></div>}
          {!shot && <div aria-hidden className="pointer-events-none absolute inset-[12%_22%] rounded-[50%] border-2 border-white/60" />}
        </div>
        <div className="flex justify-end gap-2">
          {shot ? (
            <>
              <Button type="button" variant="outline" className="rounded-full" onClick={() => setShot(null)}><RefreshCw className="size-4" />Retake</Button>
              <Button type="button" className="rounded-full" onClick={() => { const f = shot.file; stop(); setShot(null); onCapture(f); }}>Use this photo</Button>
            </>
          ) : (
            <Button type="button" className="rounded-full" disabled={starting} onClick={capture}><Camera className="size-4" />Take photo</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
