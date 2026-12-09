import React from "react";
import { AlertTriangle, CheckCircle2, Info, Lightbulb } from "lucide-react";
import {
  type CalloutType,
  normalizeCalloutLabel,
  normalizeCalloutType,
} from "@/lib/editor/callout";

const PUBLISHED_CALLOUT_ICONS: Record<CalloutType, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  tip: Lightbulb,
};

interface PublishedCalloutProps {
  type: CalloutType;
  label: string;
  children: React.ReactNode;
}

export function PublishedCallout({
  type,
  label,
  children,
}: PublishedCalloutProps) {
  const safeType = normalizeCalloutType(type);
  const safeLabel = normalizeCalloutLabel(label, safeType);
  const Icon = PUBLISHED_CALLOUT_ICONS[safeType];

  return (
    <aside
      role="note"
      aria-label={safeLabel}
      data-callout=""
      data-callout-type={safeType}
      data-callout-label={safeLabel}
      className={`swiftpy-callout swiftpy-callout-${safeType}`}
    >
      <div className="swiftpy-callout-header" data-callout-header="">
        <span className="swiftpy-callout-icon" aria-hidden="true">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="swiftpy-callout-label" data-callout-label-text="">
          {safeLabel}
        </span>
      </div>
      <div className="swiftpy-callout-body" data-callout-body="">
        {children}
      </div>
    </aside>
  );
}
