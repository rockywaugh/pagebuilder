import { requireProject } from "@/lib/project";
import { jsonError, sameOrigin } from "@/lib/security";
import { readUpload } from "@/lib/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);
  const { assetId } = await context.params;
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(assetId)) return jsonError("Unknown photo.", 404);
  const { project } = await requireProject();
  const asset = project.assets.find((item) => item.id === assetId);
  if (!asset) return jsonError("That photo is no longer on the page.", 404);
  const bytes = await readUpload(project.id, asset.id);
  if (!bytes) return jsonError("That photo is no longer on the page.", 404);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": asset.mime || "image/webp",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
