import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSessionUser } from "@/lib/auth/session";
import { contentTypesFor, MAX_UPLOAD_BYTES, ROLE_DOCUMENTS, type DocumentType } from "@/lib/onboarding/files";

/**
 * Hands the browser a short-lived token to upload one registration document
 * straight to the private Blob store (so large files skip this server). Only a
 * signed-in driver or company owner, only into their own folder, only their
 * role's document types, and only images or PDFs up to 10 MB.
 */
export async function POST(request: Request): Promise<Response> {
  // Uploads need the Blob store's read-write token (an OIDC-only Blob connection doesn't set one).
  // Without it every upload would fail, so say so plainly, and tell the owner in the logs.
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("Upload token failed: Blob store not connected (BLOB_READ_WRITE_TOKEN missing)");
    return Response.json({ error: "Document uploads aren't available right now. Please try again later or contact support." }, { status: 503 });
  }
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return Response.json({ error: "The upload couldn't start. Try again." }, { status: 400 });
  }
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getSessionUser();
        const folder =
          user?.role === "driver" && user.driverId ? `drivers/${user.driverId}`
          : user?.role === "provider" && user.providerId ? `providers/${user.providerId}`
          : null;
        if (!user || !folder) throw new UploadError("Sign in as a driver or company to upload documents.");
        const type = pathname.match(/^(drivers|providers)\/[\w-]+\/([a-z_]+)\.[a-z0-9]{2,5}$/)?.[2]?.toUpperCase() as DocumentType | undefined;
        const allowed: readonly DocumentType[] = ROLE_DOCUMENTS[user.role as "driver" | "provider"];
        if (!pathname.startsWith(`${folder}/`) || !type || !allowed.includes(type)) throw new UploadError("That file can't be uploaded here.");
        return { allowedContentTypes: contentTypesFor(type), maximumSizeInBytes: MAX_UPLOAD_BYTES, addRandomSuffix: true };
      },
    });
    return Response.json(json);
  } catch (error) {
    const message = error instanceof UploadError ? error.message : "The upload couldn't start. Try again.";
    if (!(error instanceof UploadError)) console.error("Upload token failed:", error);
    return Response.json({ error: message }, { status: 400 });
  }
}

class UploadError extends Error {}
