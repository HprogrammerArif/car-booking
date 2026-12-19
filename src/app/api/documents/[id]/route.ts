import { apiFile } from "@/lib/api/server";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Shows an uploaded registration document. The files sit in private storage,
 * so this is the only way to see them: admins can see any (each view is
 * written to the audit log), a driver or company only their own.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[id]">): Promise<Response> {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return new Response("Sign in to view this document.", { status: 401 });

  const path =
    user.role === "admin" ? `/admin/documents/${encodeURIComponent(id)}/file`
    : user.role === "driver" ? `/drivers/me/documents/${encodeURIComponent(id)}/file`
    : user.role === "provider" ? `/providers/me/documents/${encodeURIComponent(id)}/file`
    : null;
  const file = path && (await apiFile(path));
  if (!file) return new Response("Document not found.", { status: 404 });

  return new Response(file.body, {
    headers: {
      "Content-Type": file.headers.get("content-type") ?? "application/octet-stream",
      ...(file.headers.get("content-length") && { "Content-Length": file.headers.get("content-length")! }),
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
