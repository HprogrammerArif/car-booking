"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { googleSignIn } from "@/lib/auth/actions";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** The parts of Google Identity Services this button uses. */
type GoogleId = {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    ux_mode?: "popup" | "redirect";
    context?: "signin" | "signup" | "use";
    itp_support?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: { type?: "standard"; theme?: "outline" | "filled_black"; size?: "large"; text?: "continue_with" | "signup_with" | "signin_with"; shape?: "pill"; width?: number; logo_alignment?: "center" | "left"; locale?: string },
  ): void;
};
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

/** Whether "Sign in with Google" is set up (the client id is configured). */
export const googleEnabled = !!CLIENT_ID;

type GoogleButtonProps = {
  role?: "CUSTOMER" | "DRIVER" | "PROVIDER";
  next?: string | null;
  context?: "signin" | "signup";
};

/**
 * "Continue with Google". With a client id this is Google's own button: the ID
 * token it returns is checked by the API, which signs in, links or creates the
 * account (new accounts get `role`). Without one it's a look-alike placeholder.
 */
export function GoogleButton(props: GoogleButtonProps) {
  if (!CLIENT_ID) return <GooglePlaceholder context={props.context} />;
  return <GoogleIdentityButton {...props} />;
}

/** Shown until Google sign-in is configured: same look, explains it isn't ready yet. */
function GooglePlaceholder({ context = "signin" }: Pick<GoogleButtonProps, "context">) {
  const [note, setNote] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setNote(true)}
        className="flex h-11 w-full items-center justify-center gap-3 rounded-full border bg-background text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <GoogleG />
        {context === "signup" ? "Sign up with Google" : "Continue with Google"}
      </button>
      {note && (
        <p role="status" className="rounded-lg bg-muted px-3 py-2 text-center text-sm text-muted-foreground">
          Google sign-in isn&apos;t available yet — use your email below.
        </p>
      )}
    </div>
  );
}

function GoogleG() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-[18px]">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GoogleIdentityButton({ role = "CUSTOMER", next, context = "signin" }: GoogleButtonProps) {
  const router = useRouter();
  const holder = useRef<HTMLDivElement>(null);
  // Set by the script's onReady, which also fires on later mounts once it's loaded.
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // The latest props, read by Google's callback (registered once per render of the button).
  const latest = useRef({ role, next });
  useEffect(() => { latest.current = { role, next }; }, [role, next]);

  const onCredential = useCallback(({ credential }: { credential: string }) => {
    setError(undefined);
    startTransition(async () => {
      const res = await googleSignIn({ idToken: credential, ...latest.current });
      if (!res.ok) { toast.error(res.error); return setError(res.error); }
      router.replace(res.path);
      router.refresh();
    });
  }, [router]);

  useEffect(() => {
    const el = holder.current;
    const gis = window.google?.accounts.id;
    if (!ready || !el || !gis || !CLIENT_ID) return;
    gis.initialize({ client_id: CLIENT_ID, callback: onCredential, ux_mode: "popup", context, itp_support: true });
    // Google's button takes a pixel width (max 400), so match the form's.
    // Drawn again only when that width changes: redrawing changes the box's
    // height, so redrawing on every resize never settles and the form jumps.
    let drawn = 0;
    let frame = 0;
    const draw = () => {
      const width = Math.min(400, Math.max(200, Math.round(el.getBoundingClientRect().width)));
      if (width === drawn) return;
      drawn = width;
      el.replaceChildren();
      gis.renderButton(el, {
        // In English like the rest of the site, not the visitor's location's language.
        type: "standard", theme: "outline", size: "large", shape: "pill", logo_alignment: "center", locale: "en",
        text: context === "signup" ? "signup_with" : "continue_with",
        width,
      });
    };
    draw();
    const resize = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); });
    resize.observe(el);
    return () => { resize.disconnect(); cancelAnimationFrame(frame); };
  }, [ready, context, onCredential]);

  return (
    <div className="space-y-2">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      {/* A fixed height, so the form below never moves while Google draws its button. */}
      <div className="relative flex h-11 items-center justify-center overflow-hidden rounded-full">
        <div ref={holder} className="w-full [&>div]:mx-auto" />
        {(!ready || pending) && (
          <div className="absolute inset-0 grid place-items-center rounded-full border bg-background text-sm text-muted-foreground">
            {pending ? <span className="inline-flex items-center gap-2"><Loader2 aria-hidden className="size-4 animate-spin" />Signing in with Google…</span> : "Continue with Google"}
          </div>
        )}
      </div>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** "or" between the Google button and the email form. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
      <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
    </div>
  );
}
