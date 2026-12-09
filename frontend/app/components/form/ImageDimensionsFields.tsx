"use client";

import { useId } from "react";
import {
  MAX_IMAGE_DIMENSION,
  describeImageResizeBehavior,
} from "@/lib/form/image-dimensions";

interface ImageDimensionsFieldsProps {
  width: string;
  height: string;
  onWidthChange: (value: string) => void;
  onHeightChange: (value: string) => void;
  widthError?: string;
  heightError?: string;
  disabled?: boolean;
  title?: string;
  widthLabel?: string;
  heightLabel?: string;
  className?: string;
  onEnterKey?: () => void;
}

const dimensionInputClassName =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Reusable optional width and height dimension fields for image upload forms.
 */
export function ImageDimensionsFields({
  width,
  height,
  onWidthChange,
  onHeightChange,
  widthError,
  heightError,
  disabled = false,
  title = "Optional resize dimensions (px)",
  widthLabel = "Width (px)",
  heightLabel = "Height (px)",
  className = "",
  onEnterKey,
}: ImageDimensionsFieldsProps) {
  const widthId = useId();
  const heightId = useId();
  const statusNote = describeImageResizeBehavior(width, height);

  return (
    <div className={`space-y-2 rounded-xl border border-border/80 bg-background/50 p-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-foreground">
          {title}
        </span>
        <span className="text-[11px] text-foreground-muted">{statusNote}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor={widthId}
            className="block text-xs font-medium text-foreground-muted"
          >
            {widthLabel}
          </label>
          <input
            id={widthId}
            type="number"
            min={1}
            max={MAX_IMAGE_DIMENSION}
            step={1}
            inputMode="numeric"
            value={width}
            onChange={(event) => onWidthChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && onEnterKey) {
                event.preventDefault();
                onEnterKey();
              }
            }}
            disabled={disabled}
            placeholder="Original width"
            className={dimensionInputClassName}
          />
          {widthError ? (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {widthError}
            </p>
          ) : null}
        </div>
        <div className="space-y-1">
          <label
            htmlFor={heightId}
            className="block text-xs font-medium text-foreground-muted"
          >
            {heightLabel}
          </label>
          <input
            id={heightId}
            type="number"
            min={1}
            max={MAX_IMAGE_DIMENSION}
            step={1}
            inputMode="numeric"
            value={height}
            onChange={(event) => onHeightChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && onEnterKey) {
                event.preventDefault();
                onEnterKey();
              }
            }}
            disabled={disabled}
            placeholder="Original height"
            className={dimensionInputClassName}
          />
          {heightError ? (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {heightError}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
