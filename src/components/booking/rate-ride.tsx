"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { rateRide } from "@/lib/bookings/actions";
import type { RideRating } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const WORDS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

/** Five stars to pick from, as a radio group. */
function Stars({ label, value, onChange }: { label: string; value: number; onChange?: (n: number) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <span className="text-sm font-medium">{label}</span>
      <div role={onChange ? "radiogroup" : "img"} aria-label={onChange ? label : `${label}: ${value} of 5 stars`} className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => {
          const icon = <Star aria-hidden className={cn("size-6", n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />;
          return onChange ? (
            <button
              key={n} type="button" role="radio" aria-checked={n === value} aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
              onClick={() => onChange(n)} className="rounded-md p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {icon}
            </button>
          ) : <span key={n} className="p-0.5">{icon}</span>;
        })}
        <span className="ml-1 w-16 text-sm text-muted-foreground">{WORDS[value]}</span>
      </div>
    </div>
  );
}

/** After a ride: the rider's stars for the driver and the car, or what they gave. */
export function RateRide({ id, driverName, rating }: { id: string; driverName: string; rating?: RideRating | null }) {
  const router = useRouter();
  const [driverScore, setDriver] = useState(0);
  const [vehicleScore, setVehicle] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const first = driverName.split(" ")[0];

  if (rating)
    return (
      <div className="space-y-3 rounded-2xl border bg-card p-5 md:p-6">
        <h2 className="text-lg font-semibold">Your rating</h2>
        <Stars label={first} value={rating.driverScore} />
        <Stars label="The car" value={rating.vehicleScore} />
        {rating.comment && <p className="border-t pt-3 text-sm text-muted-foreground">&ldquo;{rating.comment}&rdquo;</p>}
      </div>
    );

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">How was your ride?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your stars help {first} and the fleet keep standards high.</p>
      </div>
      <div className="space-y-2">
        <Stars label={first} value={driverScore} onChange={setDriver} />
        <Stars label="The car" value={vehicleScore} onChange={setVehicle} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rate-comment">Anything to add? (optional)</Label>
        <Textarea id="rate-comment" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button
        disabled={pending || !driverScore || !vehicleScore}
        onClick={() => start(async () => {
          const res = await rateRide({ id, driverScore, vehicleScore, comment });
          if (!res.ok) { toast.error(res.error); return setError(res.error); }
          toast.success("Thanks for rating your ride");
          router.refresh();
        })}
      >
        {pending ? "Sending..." : "Send rating"}
      </Button>
    </div>
  );
}
