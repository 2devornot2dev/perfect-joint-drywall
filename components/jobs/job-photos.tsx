// components/jobs/job-photos.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ImageIcon,
  Loader2,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  confirmJobPhotoUpload,
  deleteJobPhoto,
  requestJobPhotoUpload,
  updateJobPhoto,
  type JobPhotoItem,
  type PhotoStageValue,
} from "@/lib/actions/s3-actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const STAGES: { value: PhotoStageValue; label: string; badge: string }[] = [
  {
    value: "BEFORE",
    label: "Before",
    badge: "border-slate-300 bg-white/95 text-slate-900",
  },
  {
    value: "PROGRESS",
    label: "Progress",
    badge: "border-blue-300 bg-blue-50/95 text-blue-900",
  },
  {
    value: "ISSUE",
    label: "Issue",
    badge: "border-amber-300 bg-amber-50/95 text-amber-900",
  },
  {
    value: "AFTER",
    label: "After",
    badge: "border-emerald-300 bg-emerald-50/95 text-emerald-900",
  },
];

const MAX_DIMENSION = 1920;
const COMPRESS_QUALITY = 0.82;

type UploadingItem = {
  tempId: string;
  name: string;
  status: "uploading" | "error";
  error?: string;
};

function defaultStageForStatus(jobStatus?: string): PhotoStageValue {
  if (jobStatus === "LEAD" || jobStatus === "QUOTED") return "BEFORE";
  if (jobStatus === "COMPLETED") return "AFTER";
  return "PROGRESS";
}

function inferMimeType(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif")) return "image/heif";
  return "image/jpeg";
}

async function prepareImageFile(file: File): Promise<{
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
}> {
  const mimeType = inferMimeType(file);
  if (
    mimeType === "image/heic" ||
    mimeType === "image/heif" ||
    file.size < 500 * 1024
  ) {
    return { blob: file, mimeType, sizeBytes: file.size };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { blob: file, mimeType, sizeBytes: file.size };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const outMime = mimeType === "image/png" ? "image/webp" : "image/jpeg";
    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outMime, COMPRESS_QUALITY),
    );

    if (!compressed || compressed.size >= file.size) {
      return { blob: file, mimeType, sizeBytes: file.size };
    }

    return {
      blob: compressed,
      mimeType: outMime,
      sizeBytes: compressed.size,
    };
  } catch {
    return { blob: file, mimeType, sizeBytes: file.size };
  }
}

function fmtPhotoDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function stageBadge(stage: PhotoStageValue) {
  return STAGES.find((s) => s.value === stage) ?? STAGES[1];
}

export function JobPhotos({
  jobId,
  jobStatus,
  initialPhotos,
}: {
  jobId: string;
  jobStatus?: string;
  initialPhotos: JobPhotoItem[];
}) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  const [photos, setPhotos] = useState<JobPhotoItem[]>(initialPhotos);
  const [filter, setFilter] = useState<"ALL" | PhotoStageValue>("ALL");
  const [uploadStage, setUploadStage] = useState<PhotoStageValue>(() =>
    defaultStageForStatus(jobStatus),
  );
  const [uploadCaption, setUploadCaption] = useState("");
  const [queue, setQueue] = useState<UploadingItem[]>([]);

  // Lightbox state
  const [activeId, setActiveId] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lightboxError, setLightboxError] = useState<string | null>(null);

  const filteredPhotos = useMemo(
    () =>
      filter === "ALL" ? photos : photos.filter((p) => p.stage === filter),
    [photos, filter],
  );

  const counts = useMemo(() => {
    const map: Record<PhotoStageValue, number> = {
      BEFORE: 0,
      PROGRESS: 0,
      ISSUE: 0,
      AFTER: 0,
    };
    for (const p of photos) map[p.stage] += 1;
    return map;
  }, [photos]);

  const activeIndex = useMemo(
    () => (activeId ? filteredPhotos.findIndex((p) => p.id === activeId) : -1),
    [activeId, filteredPhotos],
  );
  const activePhoto = activeIndex >= 0 ? filteredPhotos[activeIndex] : null;

  const openPhoto = (photo: JobPhotoItem | null) => {
    setActiveId(photo?.id ?? null);
    setCaptionDraft(photo?.caption ?? "");
    setConfirmDelete(false);
    setLightboxError(null);
  };

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (!activePhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") openPhoto(null);
      if (e.key === "ArrowLeft" && activeIndex > 0) {
        openPhoto(filteredPhotos[activeIndex - 1]);
      }
      if (e.key === "ArrowRight" && activeIndex < filteredPhotos.length - 1) {
        openPhoto(filteredPhotos[activeIndex + 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePhoto, activeIndex, filteredPhotos]);

  const uploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const chosenStage = uploadStage;
    const chosenCaption = uploadCaption.trim();

    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (libraryInputRef.current) libraryInputRef.current.value = "";

    const tempItems: UploadingItem[] = files.map((file, i) => ({
      tempId: `${Date.now()}-${i}-${file.name}`,
      name: file.name,
      status: "uploading",
    }));
    setQueue((prev) => [...tempItems, ...prev]);

    let anySuccess = false;

    await Promise.all(
      files.map(async (file, i) => {
        const tempId = tempItems[i].tempId;
        try {
          const prepared = await prepareImageFile(file);

          const req = await requestJobPhotoUpload({
            jobId,
            mimeType: prepared.mimeType,
            sizeBytes: prepared.sizeBytes,
          });
          if (req.status === "error") {
            throw new Error(req.message);
          }

          const putRes = await fetch(req.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": prepared.mimeType },
            body: prepared.blob,
          });
          if (!putRes.ok) {
            throw new Error(`Upload failed (${putRes.status})`);
          }

          const saved = await confirmJobPhotoUpload({
            jobId,
            key: req.key,
            mimeType: prepared.mimeType,
            sizeBytes: prepared.sizeBytes,
            stage: chosenStage,
            caption: chosenCaption || undefined,
          });
          if (saved.status === "error") {
            throw new Error(saved.message);
          }

          anySuccess = true;
          setPhotos((prev) => [saved.photo, ...prev]);
          setQueue((prev) => prev.filter((item) => item.tempId !== tempId));
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Upload failed.";
          setQueue((prev) =>
            prev.map((item) =>
              item.tempId === tempId
                ? { ...item, status: "error", error: message }
                : item,
            ),
          );
        }
      }),
    );

    if (anySuccess) setUploadCaption("");
  };

  const handleUpdate = async (
    photo: JobPhotoItem,
    patch: {
      stage?: PhotoStageValue;
      caption?: string | null;
      isPortfolio?: boolean;
    },
  ) => {
    setSavingMeta(true);
    setLightboxError(null);
    const res = await updateJobPhoto({ photoId: photo.id, ...patch });
    setSavingMeta(false);

    if (res.status === "error") {
      setLightboxError(res.message);
      return;
    }

    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photo.id
          ? {
              ...p,
              stage: res.photo.stage,
              caption: res.photo.caption,
              isPortfolio: res.photo.isPortfolio,
            }
          : p,
      ),
    );
  };

  const handleDelete = async (photo: JobPhotoItem) => {
    setDeleting(true);
    setLightboxError(null);
    const res = await deleteJobPhoto(photo.id);
    setDeleting(false);

    if (res.status === "error") {
      setLightboxError(res.message);
      return;
    }

    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    openPhoto(null);
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ImageIcon className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-slate-900">Job photos</h2>
        </div>
        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-700">
          {photos.length}
        </span>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Upload controls */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Tag new photos as
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STAGES.map((s) => {
                const active = uploadStage === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setUploadStage(s.value)}
                    className={cn(
                      "min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors sm:min-h-8",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100",
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            value={uploadCaption}
            onChange={(e) => setUploadCaption(e.target.value)}
            maxLength={300}
            placeholder="Optional note (e.g. Garage Type X installed)"
            className="h-11 border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 shadow-xs focus-visible:border-primary focus-visible:ring-primary/25 sm:h-9 sm:text-sm"
          />

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => uploadFiles(e.target.files)}
          />
          <input
            ref={libraryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => uploadFiles(e.target.files)}
          />

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="h-11 font-medium shadow-xs sm:h-9"
            >
              <Camera className="size-4" />
              Take photo
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => libraryInputRef.current?.click()}
              className="h-11 border-slate-300 bg-white font-medium text-slate-900 hover:border-slate-400 hover:bg-slate-100 sm:h-9"
            >
              <Upload className="size-4 text-primary" />
              Upload
            </Button>
          </div>
        </div>

        {/* Upload progress / errors */}
        {queue.length > 0 && (
          <ul className="space-y-2">
            {queue.map((item) => (
              <li
                key={item.tempId}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium",
                  item.status === "error"
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-primary/25 bg-primary/5 text-slate-800",
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {item.status === "uploading" && (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                  )}
                  <span className="truncate">{item.name}</span>
                  {item.error && (
                    <span className="shrink-0">— {item.error}</span>
                  )}
                </div>
                {item.status === "error" && (
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() =>
                      setQueue((prev) =>
                        prev.filter((q) => q.tempId !== item.tempId),
                      )
                    }
                    className="shrink-0 rounded p-0.5 hover:bg-destructive/15"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Filter tabs */}
        {photos.length > 0 && (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                filter === "ALL"
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50",
              )}
            >
              All ({photos.length})
            </button>
            {STAGES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setFilter(s.value)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                  filter === s.value
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50",
                )}
              >
                {s.label} ({counts[s.value]})
              </button>
            ))}
          </div>
        )}

        {/* Thumbnail grid */}
        {filteredPhotos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {photos.length === 0
                ? "No photos uploaded yet"
                : `No ${filter.toLowerCase()} photos`}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Snap before/progress/after shots to protect the job and track
              drying coats.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
            {filteredPhotos.map((photo) => {
              const badge = stageBadge(photo.stage);
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => openPhoto(photo)}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-slate-300 bg-slate-200 text-left shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption ?? `${badge.label} job photo`}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <span
                    className={cn(
                      "absolute top-2 left-2 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-sm",
                      badge.badge,
                    )}
                  >
                    {badge.label}
                  </span>
                  {photo.isPortfolio && (
                    <span
                      aria-label="Portfolio photo"
                      className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-full bg-slate-900/85 text-amber-300 shadow-sm"
                    >
                      <Star className="size-3.5 fill-current" />
                    </span>
                  )}
                  {photo.caption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/50 to-transparent px-2.5 pt-7 pb-2">
                      <p className="truncate text-[11px] font-medium text-white">
                        {photo.caption}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-screen lightbox */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white"
        >
          {/* Top bar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/15 bg-slate-900/80 px-4 py-3">
            <p className="truncate text-xs font-medium text-slate-200">
              {activeIndex + 1} / {filteredPhotos.length} ·{" "}
              {fmtPhotoDate(activePhoto.createdAt)}
            </p>
            <div className="flex items-center gap-1.5">
              <a
                href={activePhoto.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open full image"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <Download className="size-4" />
              </a>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => openPhoto(null)}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Image area */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-3 sm:p-6">
            {activeIndex > 0 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => openPhoto(filteredPhotos[activeIndex - 1])}
                className="absolute left-3 z-10 inline-flex size-10 items-center justify-center rounded-full border border-white/20 bg-slate-900/85 text-white backdrop-blur hover:bg-slate-800"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}

            <img
              src={activePhoto.url}
              alt={activePhoto.caption ?? "Job photo"}
              className="max-h-full max-w-full rounded-lg object-contain"
            />

            {activeIndex < filteredPhotos.length - 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => openPhoto(filteredPhotos[activeIndex + 1])}
                className="absolute right-3 z-10 inline-flex size-10 items-center justify-center rounded-full border border-white/20 bg-slate-900/85 text-white backdrop-blur hover:bg-slate-800"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>

          {/* Bottom controls */}
          <div className="shrink-0 space-y-3 border-t border-white/15 bg-slate-900 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {lightboxError && (
              <p className="rounded-lg bg-destructive/20 px-3 py-1.5 text-xs font-medium text-rose-200">
                {lightboxError}
              </p>
            )}

            {/* Stage + Portfolio toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {STAGES.map((s) => {
                  const active = activePhoto.stage === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      disabled={savingMeta}
                      onClick={() =>
                        handleUpdate(activePhoto, { stage: s.value })
                      }
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-white/25 bg-white/10 text-slate-100 hover:bg-white/20",
                      )}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={savingMeta}
                onClick={() =>
                  handleUpdate(activePhoto, {
                    isPortfolio: !activePhoto.isPortfolio,
                  })
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50",
                  activePhoto.isPortfolio
                    ? "border-amber-300 bg-amber-300/20 text-amber-200"
                    : "border-white/25 bg-white/10 text-slate-100 hover:bg-white/20",
                )}
              >
                <Star
                  className={cn(
                    "size-3.5",
                    activePhoto.isPortfolio && "fill-current",
                  )}
                />
                Portfolio
              </button>
            </div>

            {/* Caption + Delete */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-1 gap-2">
                <Input
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  maxLength={300}
                  placeholder="Add a note…"
                  className="h-10 border-white/25 bg-white/10 text-base text-white placeholder:text-slate-400 sm:h-9 sm:text-sm"
                />
                <Button
                  type="button"
                  disabled={
                    savingMeta ||
                    captionDraft.trim() === (activePhoto.caption ?? "")
                  }
                  onClick={() =>
                    handleUpdate(activePhoto, {
                      caption: captionDraft.trim() || null,
                    })
                  }
                  className="h-10 shrink-0 font-medium sm:h-9"
                >
                  {savingMeta ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                  Save
                </Button>
              </div>

              {confirmDelete ? (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={deleting}
                    onClick={() => handleDelete(activePhoto)}
                    className="h-10 flex-1 sm:h-9 sm:flex-none"
                  >
                    {deleting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    Confirm delete
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="h-10 border-white/25 bg-white/10 text-white hover:bg-white/20 sm:h-9"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDelete(true)}
                  className="h-10 border-rose-400/50 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25 hover:text-white sm:h-9"
                >
                  <Trash2 className="size-4" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}