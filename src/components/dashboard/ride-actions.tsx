"use client";

import { useRouter } from "next/navigation";
import type { RowAction } from "@/lib/dashboards/types";
import { Actions } from "./panel-view";

/**
 * A ride page's buttons. Releasing a job takes the ride away from the driver,
 * so it goes back to their list instead of reloading a page they can no longer see.
 */
export function RideActions({ actions, back }: { actions: RowAction[]; back: string }) {
  const router = useRouter();
  const release = actions.filter((a) => a.op.kind === "job.release");
  const rest = actions.filter((a) => a.op.kind !== "job.release");
  return (
    <div className="flex flex-wrap items-start gap-2">
      {rest.length > 0 && <Actions actions={rest} />}
      {release.length > 0 && <Actions actions={release} onDone={() => router.push(back)} />}
    </div>
  );
}
