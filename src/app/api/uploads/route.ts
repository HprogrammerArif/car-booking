import { api, ApiError, errorMessage } from "@/lib/api/server";
import { getSessionUser } from "@/lib/auth/session";
import { contentTypesFor, MAX_UPLOAD_BYTES, ROLE_DOCUMENTS, type DocumentType } from "@/lib/onboarding/files";

/**
 * Takes one registration document from the browser (the file is the request
 * body, its document type in `?type=`) and hands it to the API, which checks
 * its bytes and stores it privately (R2 in production). Only a signed-in driver
 * or company owner, only their role's document types, only images or PDFs up
 * to 10 MB. Answers `{ storageKey }`, which the form then records.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await getSessionUser();
  const role = user?.role === "driver" && user.driverId ? "driver" : user?.role === "provider" && user.providerId ? "provider" : null;
  if (!role) return fail("Sign in as a driver or company to upload documents.", 401);

  const type = new URL(request.url).searchParams.get("type")?.toUpperCase() as DocumentType | undefined;
  const allowed: readonly DocumentType[] = ROLE_DOCUMENTS[role];
  if (!type || !allowed.includes(type)) return fail("That file can't be uploaded here.", 400);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentTypesFor(type).includes(contentType)) return fail("Use a PDF, or a JPG, PNG, WebP or HEIC photo.", 400);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES) return fail("That file is over 10 MB. Try a smaller one.", 413);

  const bytes = await request.arrayBuffer().catch(() => null);
  if (!bytes?.byteLength) return fail("The upload didn't arrive. Try again.", 400);
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return fail("That file is over 10 MB. Try a smaller one.", 413);

  const form = new FormData();
  form.set("type", type);
  form.set("file", new Blob([bytes], { type: contentType }), "document");
  try {
    const { storageKey } = await api<{ storageKey: string }>(`/${role === "driver" ? "drivers" : "providers"}/me/documents/upload`, { method: "POST", body: form });
    return Response.json({ storageKey });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status >= 500) console.error("Document upload failed:", error);
    return fail(errorMessage(error), error instanceof ApiError && error.status < 500 ? error.status : 502);
  }
}

const fail = (error: string, status: number) => Response.json({ error }, { status });
