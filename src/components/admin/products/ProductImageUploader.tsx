"use client";

import { useId } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ImageIcon, Star, UploadCloud, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { HintedLabel } from "@/components/admin/AdminHint";

/** WooCommerce-ish, and as many as a product page can show before it becomes a slideshow. */
export const maxGalleryImages = 10;

/**
 * Push one file into the `product-images` bucket and hand back its public URL.
 *
 * Lifted verbatim out of `ProductUploadWorkspace`, which was about to be
 * deleted with the only working copy of it inside — the edit form in
 * `ProductManagement` had its own near-identical `uploadFile`, and the two had
 * already drifted on the gallery path.
 */
export async function uploadProductImage(file: File, pathPrefix: string): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const filePath = `${pathPrefix}/${fileName}`;
  const { error } = await supabase.storage.from("product-images").upload(filePath, file);
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from("product-images").getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * A picture that may be a file waiting to upload or a URL already stored.
 *
 * Both cases have to render identically. An edit that only changes the gallery
 * order must not re-upload the eight photos that have not moved, and a create
 * has nothing but files — so the grid speaks one shape.
 */
export type PhotoDraft =
  | { kind: "stored"; url: string }
  | { kind: "file"; file: File; preview: string };

export function photoPreview(photo: PhotoDraft): string {
  return photo.kind === "stored" ? photo.url : photo.preview;
}

/** Longest side, in pixels, of a photo after shrinking. Sharp on any phone or laptop. */
const maxPhotoSide = 2000;
/** Photos under this size and under `maxPhotoSide` go up untouched. */
const shrinkAboveBytes = 1024 * 1024;

/**
 * Make a phone photo small enough to upload quickly over mobile data.
 *
 * A 12 MP camera photo is 4 to 6 MB and the product page never shows it larger
 * than about 1200 px. Anything big is redrawn at 2000 px on its longest side as
 * a JPEG, which usually lands around 300 to 500 KB. If the browser cannot decode
 * the file (old browsers, HEIC on some desktops) the original goes up instead.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longest = Math.max(bitmap.width, bitmap.height);
    if (file.size <= shrinkAboveBytes && longest <= maxPhotoSide) {
      bitmap.close();
      return file;
    }
    const scale = Math.min(1, maxPhotoSide / longest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    // JPEG has no transparency; white is what a PNG cut-out sits on in the shop.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/**
 * A data URL for the thumbnail, because the file has no URL until it is uploaded.
 * Big photos are shrunk here, once, so both the preview and the upload are small.
 */
export async function readPhotoFile(original: File): Promise<PhotoDraft> {
  const file = await shrinkPhoto(original);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) =>
      resolve({ kind: "file", file, preview: String(event.target?.result || "") });
    reader.readAsDataURL(file);
  });
}

/**
 * Upload whatever is still a file and return the full list of URLs, in order.
 *
 * Order is the point: `product_media.sort_order` is written from the array
 * index, so uploading first and appending afterwards would silently reshuffle
 * a gallery the seller had arranged.
 */
export async function resolvePhotoUrls(
  photos: readonly PhotoDraft[],
  pathPrefix: string,
  /** Called once per file that finishes uploading, for a progress count. */
  onUploaded?: () => void,
): Promise<string[]> {
  const uploaded = await Promise.all(
    photos.map(async (photo) => {
      if (photo.kind === "stored") return photo.url;
      const url = await uploadProductImage(photo.file, pathPrefix);
      onUploaded?.();
      return url;
    }),
  );
  return uploaded;
}

const thumbTool =
  "grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white disabled:opacity-30";

function Thumb({
  photo,
  position,
  count,
  onRemove,
  onMove,
  onMakeMain,
}: {
  photo: PhotoDraft;
  position: number;
  count: number;
  onRemove: () => void;
  onMove: (step: -1 | 1) => void;
  onMakeMain: () => void;
}) {
  const source = photoPreview(photo);
  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl bg-[var(--color-brand-tint)]">
      {photo.kind === "stored" ? (
        <Image src={source} alt="" fill sizes="96px" className="object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source} alt="" className="h-full w-full object-cover" />
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove photo ${position + 1}`}
        className={`absolute right-1 top-1 ${thumbTool}`}
      >
        <X size={13} />
      </button>
      <button
        type="button"
        onClick={onMakeMain}
        aria-label={`Make photo ${position + 1} the main photo`}
        title="Make this the main photo"
        className={`absolute left-1 top-1 ${thumbTool}`}
      >
        <Star size={13} />
      </button>
      <div className="absolute inset-x-1 bottom-1 flex justify-between">
        <button
          type="button"
          onClick={() => onMove(-1)}
          disabled={position === 0}
          aria-label={`Move photo ${position + 1} left`}
          className={thumbTool}
        >
          <ChevronLeft size={14} />
        </button>
        <button
          type="button"
          onClick={() => onMove(1)}
          disabled={position === count - 1}
          aria-label={`Move photo ${position + 1} right`}
          className={thumbTool}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

/**
 * Step 2 of the wizard: the one photo shoppers see, and the strip beneath it.
 *
 * Both inputs are `sr-only` behind a `<label>` rather than styled file inputs,
 * because a styled `<input type=file>` cannot be made to look like anything on
 * a tablet and the whole drop zone should be the tap target.
 */
export default function ProductImageUploader({
  main,
  gallery,
  error,
  onMainChange,
  onGalleryChange,
}: {
  main: PhotoDraft | null;
  gallery: readonly PhotoDraft[];
  error?: string | null;
  onMainChange: (photo: PhotoDraft | null) => void;
  onGalleryChange: (photos: PhotoDraft[]) => void;
}) {
  const mainInputId = useId();
  const galleryInputId = useId();
  const remaining = maxGalleryImages - gallery.length;

  async function addGallery(files: FileList | null) {
    if (!files) return;
    const accepted = Array.from(files).slice(0, Math.max(0, remaining));
    if (accepted.length === 0) return;
    const drafts = await Promise.all(accepted.map(readPhotoFile));
    onGalleryChange([...gallery, ...drafts]);
  }

  return (
    <div className="space-y-6">
      <div>
        <HintedLabel
          label="Main photo"
          required
          htmlFor={mainInputId}
          hint="The one picture shoppers see on the shop page and in search results. Use a clear photo of the whole product on a plain background."
        />
        <label
          htmlFor={mainInputId}
          className="mt-2 flex min-h-[11rem] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-line)] bg-[var(--color-cream)] p-6 transition hover:bg-[var(--color-brand-tint)]"
        >
          {main ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoPreview(main)} alt="" className="h-40 rounded-xl object-cover" />
          ) : (
            <>
              <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--color-surface)]">
                <ImageIcon size={24} style={{ color: "var(--color-brand-deep)" }} />
              </span>
              <span className="text-sm font-semibold">Tap to choose the main photo</span>
            </>
          )}
          <input
            id={mainInputId}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              onMainChange(file ? await readPhotoFile(file) : null);
            }}
          />
        </label>
        {main && (
          <button
            type="button"
            onClick={() => onMainChange(null)}
            className="admin-button-ghost mt-2 min-h-11 rounded-xl px-3 text-sm font-semibold"
          >
            Choose a different photo
          </button>
        )}
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
      </div>

      <div>
        <HintedLabel
          label="More photos"
          htmlFor={galleryInputId}
          hint={`Extra angles, close-ups of the fabric, or the product being worn. Shoppers swipe through these on the product page. Up to ${maxGalleryImages}.`}
        />
        <label
          htmlFor={galleryInputId}
          className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--color-line)] bg-[var(--color-cream)] p-5 transition hover:bg-[var(--color-brand-tint)] ${
            remaining <= 0 ? "pointer-events-none opacity-45" : ""
          }`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--color-surface)]">
            <UploadCloud size={20} style={{ color: "var(--color-brand-deep)" }} />
          </span>
          <span className="text-sm font-semibold">Tap to add more photos</span>
          <span className="text-xs text-[var(--color-ink-soft)]">
            {remaining > 0 ? `${remaining} more can be added` : "That is the most we can show"}
          </span>
          <input
            id={galleryInputId}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(event) => void addGallery(event.target.files)}
          />
        </label>
        {gallery.length > 0 && (
          <>
            <p className="mt-4 text-xs text-[var(--color-ink-soft)]">
              Shoppers see these in this order. Use the arrows to move one, or the star to make it
              the main photo.
            </p>
            <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {gallery.map((photo, index) => (
                <Thumb
                  key={`${photo.kind}-${index}-${photoPreview(photo).slice(-24)}`}
                  photo={photo}
                  position={index}
                  count={gallery.length}
                  onRemove={() => onGalleryChange(gallery.filter((_, position) => position !== index))}
                  onMove={(step) => {
                    const next = [...gallery];
                    const target = index + step;
                    [next[index], next[target]] = [next[target], next[index]];
                    onGalleryChange(next);
                  }}
                  onMakeMain={() => {
                    // The old main photo takes this one's place, so nothing is lost.
                    const next = [...gallery];
                    if (main) next[index] = main;
                    else next.splice(index, 1);
                    onMainChange(photo);
                    onGalleryChange(next);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
