"use client";

import { useRef, useState } from "react";
import { ApiError, uploadImage } from "@/lib/admin/api";
import { quietButtonClass } from "./ui";

const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/gif,image/avif";
const TRIM_SUPPORTED_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

async function trimLogoWhitespace(file: File): Promise<File> {
  if (!TRIM_SUPPORTED_TYPES.has(file.type.toLowerCase())) return file;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return file;

    const scanCanvas = document.createElement("canvas");
    scanCanvas.width = w;
    scanCanvas.height = h;
    const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });
    if (!scanCtx) return file;
    scanCtx.drawImage(img, 0, 0);

    const { data } = scanCtx.getImageData(0, 0, w, h);
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        if (a > 15 && (r < 246 || g < 246 || b < 246)) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return file;
    const contentW = maxX - minX + 1;
    const contentH = maxY - minY + 1;
    if (contentW / w >= 0.9 && contentH / h >= 0.9) return file;

    const pad = Math.max(8, Math.round(Math.max(contentW, contentH) * 0.03));
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, contentW + pad * 2);
    const sh = Math.min(h - sy, contentH + pad * 2);

    const outCanvas = document.createElement("canvas");
    outCanvas.width = sw;
    outCanvas.height = sh;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return file;

    const isJpeg = file.type.toLowerCase() === "image/jpeg" || file.type.toLowerCase() === "image/jpg";
    if (isJpeg) {
      outCtx.fillStyle = "#ffffff";
      outCtx.fillRect(0, 0, sw, sh);
    }
    outCtx.drawImage(scanCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const outType = isJpeg ? "image/jpeg" : "image/png";
    const blob = await new Promise<Blob | null>((resolve) =>
      outCanvas.toBlob(resolve, outType, isJpeg ? 0.95 : undefined),
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "logo";
    const ext = isJpeg ? ".jpg" : ".png";
    return new File([blob], `${baseName}${ext}`, { type: outType });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImageUploadField({
  label,
  value,
  onChange,
  token,
  folder,
  contain = false,
  trimWhitespace = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  token: string;
  folder: "events" | "artists" | "sponsors" | "team" | "general";
  contain?: boolean;
  trimWhitespace?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  async function uploadFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const prepared = trimWhitespace ? await trimLogoWhitespace(file) : file;
      const uploaded = await uploadImage(prepared, token, folder);
      onChange(uploaded.url);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not upload image");
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    void uploadFile(file);
  }

  function handleDrop(event: React.DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = event.dataTransfer.files?.[0];
    void uploadFile(file);
  }

  return (
    <div className="grid gap-2 text-sm text-muted">
      <span>{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_IMAGES}
        className="hidden"
        onChange={handleFileChange}
      />

      {value ? (
        <div className="grid gap-3 rounded-rasa border border-line bg-tint/40 p-3">
          <div className={contain ? "flex items-center justify-center overflow-hidden rounded-lg bg-white p-4" : "overflow-hidden rounded-lg bg-white"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className={contain ? "max-h-36 w-auto object-contain" : "max-h-56 w-auto rounded-lg object-cover"}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={quietButtonClass}
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? "Uploading…" : "Replace image"}
            </button>
            <button
              type="button"
              disabled={uploading}
              className="rounded-rasa border border-line bg-white px-3 py-2 text-sm text-burg hover:bg-tint disabled:opacity-60"
              onClick={() => onChange("")}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-rasa border-2 border-dashed px-4 py-6 text-center transition disabled:cursor-wait disabled:opacity-60 ${
            dragging ? "border-plum bg-tint2/50" : "border-line bg-tint/30 hover:border-plum"
          }`}
        >
          <UploadIcon />
          <span className="font-medium text-plum">
            {uploading ? "Uploading image…" : `Upload ${label.toLowerCase()}`}
          </span>
          <span className="text-xs text-muted">Drag &amp; drop or click to choose (JPEG, PNG, WebP, GIF, AVIF · max 10 MB)</span>
        </button>
      )}

      {error ? <p className="text-xs text-burg">{error}</p> : null}
    </div>
  );
}

export function GalleryUploadField({
  label,
  urls,
  onChange,
  token,
  folder,
}: {
  label: string;
  urls: string[];
  onChange: (next: string[]) => void;
  token: string;
  folder: "events" | "artists" | "sponsors" | "team" | "general";
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const results = await Promise.all(files.map((file) => uploadImage(file, token, folder)));
      onChange([...urls, ...results.map((r) => r.url)]);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not upload one or more photos");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-2 text-sm text-muted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{label}</span>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT_IMAGES}
          className="hidden"
          onChange={handleFiles}
        />
        <button
          type="button"
          className={quietButtonClass}
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? "Uploading…" : "Upload photos"}
        </button>
      </div>
      {error ? <p className="text-xs text-burg">{error}</p> : null}
      {urls.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {urls.map((url, index) => (
            <div key={`${url}-${index}`} className="group relative overflow-hidden rounded-rasa border border-line bg-tint">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Gallery ${index + 1}`} className="aspect-[4/5] w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(urls.filter((_, i) => i !== index))}
                className="absolute top-1.5 right-1.5 rounded-full bg-white/95 px-2 py-0.5 text-xs font-medium text-burg shadow-xs hover:bg-white"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted">No gallery photos uploaded yet.</p>
      )}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-plum"
      aria-hidden
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}
