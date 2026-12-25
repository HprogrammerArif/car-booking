"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** Pops up a form action's error each time it comes back, as well as showing it on the form. */
export function useErrorToast(state: unknown) {
  useEffect(() => {
    const error = (state as { error?: unknown } | null | undefined)?.error;
    if (typeof error === "string" && error) toast.error(error);
  }, [state]);
}
