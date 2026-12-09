"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { UploadCloud, X } from "lucide-react";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE_BYTES = 2 * 1024 * 1024;

interface ImageDropzoneProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  currentImageUrl?: string | null;
  error?: string;
}

export default function ImageDropzone({
  file,
  onFileChange,
  currentImageUrl,
  error,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const accept = (candidate: File | undefined) => {
    if (!candidate) return;
    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setLocalError("Only JPG, PNG, WebP, or GIF images are allowed.");
      return;
    }
    if (candidate.size > MAX_SIZE_BYTES) {
      setLocalError("The image must be 2 MB or smaller.");
      return;
    }
    setLocalError("");
    onFileChange(candidate);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files?.[0]);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    accept(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const shownImage = previewUrl ?? currentImageUrl ?? null;
  const message = localError || error;

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={handleKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed p-4 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
          dragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/60 hover:bg-background-alt/60"
        }`}
      >
        {shownImage ? (
          <img
            src={shownImage}
            alt="Display picture preview"
            className="h-20 w-20 shrink-0 rounded-full border border-border object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UploadCloud className="h-7 w-7" />
          </span>
        )}
        <div className="min-w-0 text-sm">
          <p className="font-medium text-foreground">
            {dragging
              ? "Drop the image here"
              : "Drag & drop an image, or click to browse"}
          </p>
          <p className="mt-0.5 text-xs text-foreground-muted">
            JPG, PNG, WebP, or GIF up to 2 MB · Converted to WebP.
          </p>
          {file && (
            <p className="mt-1 truncate text-xs text-foreground-muted">
              {file.name}
            </p>
          )}
        </div>
        {file && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onFileChange(null);
              setLocalError("");
            }}
            aria-label="Remove selected image"
            className="ml-auto rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        onChange={handleChange}
        className="hidden"
      />
      {message && <p className="text-xs text-red-500">{message}</p>}
    </div>
  );
}
