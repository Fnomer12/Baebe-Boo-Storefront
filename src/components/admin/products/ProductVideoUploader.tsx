"use client";

import { useId, useState } from "react";
import { Film, X } from "lucide-react";
import { HintedLabel } from "@/components/admin/AdminHint";
import { maxProductVideos } from "@/domain/admin-products";
import type { PhotoDraft } from "./ProductImageUploader";

/**
 * Supabase's default per-file upload limit. A bigger clip would fail only
 * after minutes of uploading, so it is turned away when it is picked.
 */
export const maxVideoBytes = 50 * 1024 * 1024;

/**
 * An object URL, not the data URL photos use: reading a 40 MB clip into a
 * string just to show a thumbnail would stall a tablet.
 */
function readVideoFile(file: File): PhotoDraft {
  return { kind: "file", file, preview: URL.createObjectURL(file) };
}

function VideoThumb({ video, onRemove }: { video: PhotoDraft; onRemove: () => void }) {
  const source = video.kind === "stored" ? video.url : video.preview;
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
      <video src={source} muted playsInline preload="metadata" className="h-full w-full object-cover" />
      <span className="absolute bottom-1 left-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white">
        <Film size={12} />
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove this video"
        className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"
      >
        <X size={13} />
      </button>
    </div>
  );
}

/** The videos strip on the photos step. Shoppers see these after the photos. */
export default function ProductVideoUploader({
  videos,
  onChange,
}: {
  videos: readonly PhotoDraft[];
  onChange: (videos: PhotoDraft[]) => void;
}) {
  const inputId = useId();
  const [problem, setProblem] = useState("");
  const remaining = maxProductVideos - videos.length;

  function addVideos(files: FileList | null) {
    if (!files) return;
    const picked = Array.from(files);
    const tooBig = picked.filter((file) => file.size > maxVideoBytes);
    const accepted = picked.filter((file) => file.size <= maxVideoBytes).slice(0, Math.max(0, remaining));
    setProblem(
      tooBig.length > 0
        ? `${tooBig.map((file) => file.name).join(", ")} is over 50 MB. Trim the clip or send it at a lower quality, then try again.`
        : "",
    );
    if (accepted.length > 0) onChange([...videos, ...accepted.map(readVideoFile)]);
  }

  function remove(index: number) {
    const video = videos[index];
    if (video?.kind === "file") URL.revokeObjectURL(video.preview);
    onChange(videos.filter((_, position) => position !== index));
  }

  return (
    <div>
      <HintedLabel
        label="Videos"
        htmlFor={inputId}
        hint={`Short clips of the product being unboxed, worn or turned around. Shoppers play them after the photos. Up to ${maxProductVideos}, 50 MB each. MP4 plays on every phone.`}
      />
      <label
        htmlFor={inputId}
        className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--color-line)] bg-[var(--color-cream)] p-5 transition hover:bg-[var(--color-brand-tint)] ${
          remaining <= 0 ? "pointer-events-none opacity-45" : ""
        }`}
      >
        <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--color-surface)]">
          <Film size={20} style={{ color: "var(--color-brand-deep)" }} />
        </span>
        <span className="text-sm font-semibold">Tap to add videos</span>
        <span className="text-xs text-[var(--color-ink-soft)]">
          {remaining > 0 ? `${remaining} more can be added` : "That is the most we can show"}
        </span>
        <input
          id={inputId}
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          multiple
          className="sr-only"
          onChange={(event) => {
            addVideos(event.target.files);
            // Lets the same clip be picked again after it was removed.
            event.target.value = "";
          }}
        />
      </label>
      {problem && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {problem}
        </p>
      )}
      {videos.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {videos.map((video, index) => (
            <VideoThumb
              key={`${video.kind}-${index}-${(video.kind === "stored" ? video.url : video.preview).slice(-24)}`}
              video={video}
              onRemove={() => remove(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
