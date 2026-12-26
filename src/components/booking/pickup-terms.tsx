import { Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/** The free waiting time and, at airports, where to meet the driver. */
export function PickupTerms({ wait, meet, driver, className }: { wait?: string; meet?: string; driver?: boolean; className?: string }) {
  if (!wait && !meet) return null;
  return (
    <div className={cn("space-y-2.5 rounded-xl bg-muted/60 px-4 py-3 text-sm", className)}>
      {wait && (
        <p className="flex items-start gap-3">
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
          <span><span className="block text-xs text-muted-foreground">{driver ? "Waiting included" : "Free waiting"}</span>{wait}</span>
        </p>
      )}
      {meet && (
        <p className="flex items-start gap-3">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
          <span><span className="block text-xs text-muted-foreground">{driver ? "Where riders are told to meet you" : "Where to meet your driver"}</span><span className="whitespace-pre-line">{meet}</span></span>
        </p>
      )}
    </div>
  );
}
