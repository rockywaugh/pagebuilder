import { recordAnalyticsEvent, visitorHashFor } from "@/lib/analytics-db";
import { findProjectIdBySlug } from "@/lib/published";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";
import { corsPublicPost, jsonError, readJsonLimited } from "@/lib/security";
import { isValidSiteSlug } from "@/lib/site-url";
import { loadProject } from "@/lib/store";

const cors = corsPublicPost();

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  const limited = rateLimit(clientKey(request, "monetize"), 400);
  if (!limited.ok) return jsonError("Too many events.", 429);

  const body = await readJsonLimited<{ site?: string; kind?: string; path?: string }>(request, 4_096);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Bad event." }, { status: 400, headers: cors });
  }

  const siteRaw = cleanText(body.site || "", 80).toLowerCase();
  const site = siteRaw === "pagebuilder" || isValidSiteSlug(siteRaw) ? siteRaw : "";
  if (!site) return Response.json({ error: "Unknown site." }, { status: 400, headers: cors });

  const projectId = site === "pagebuilder" ? null : await findProjectIdBySlug(site);
  const project = projectId ? await loadProject(projectId) : null;

  recordAnalyticsEvent({
    site,
    ownerId: project?.ownerId ?? null,
    event: "impression",
    path: cleanText(body.path || "", 180),
    visitorHash: visitorHashFor(request),
  });

  return Response.json({ ok: true }, { headers: cors });
}
