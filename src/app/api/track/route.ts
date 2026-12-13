import {
  isAnalyticsEvent,
  recordAnalyticsEvent,
  visitorHashFor,
} from "@/lib/analytics-db";
import { cleanText } from "@/lib/sanitize";
import { corsPublicPost, jsonError, readJsonLimited } from "@/lib/security";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { findProjectIdBySlug } from "@/lib/published";
import { loadProject } from "@/lib/store";
import { isValidSiteSlug } from "@/lib/site-url";

const cors = corsPublicPost();

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  const limited = rateLimit(clientKey(request, "track"), 400);
  if (!limited.ok) return jsonError("Too many events.", 429);

  const body = await readJsonLimited<{
    site?: string;
    event?: string;
    path?: string;
    referrer?: string;
    meta?: { text?: string };
  }>(request, 8_192);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Bad event." }, { status: 400, headers: cors });
  }

  const siteRaw = cleanText(body.site || "", 80).toLowerCase();
  const site = siteRaw === "pagebuilder" || isValidSiteSlug(siteRaw) ? siteRaw : "";
  if (!site) return Response.json({ error: "Unknown site." }, { status: 400, headers: cors });
  const eventName = body.event || "";
  if (!isAnalyticsEvent(eventName)) {
    return Response.json({ error: "Unknown event." }, { status: 400, headers: cors });
  }

  const projectId = site === "pagebuilder" ? null : await findProjectIdBySlug(site);
  const project = projectId ? await loadProject(projectId) : null;

  recordAnalyticsEvent({
    site,
    ownerId: project?.ownerId ?? null,
    event: eventName,
    path: cleanText(body.path || "", 180),
    referrer: cleanText(body.referrer || "", 180),
    visitorHash: visitorHashFor(request),
    meta: body.meta?.text ? { text: cleanText(body.meta.text, 80) } : undefined,
  });

  return Response.json({ ok: true }, { headers: cors });
}
