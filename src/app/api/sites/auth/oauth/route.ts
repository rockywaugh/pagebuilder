import { firstNameOf } from "@/lib/checkout";
import { isValidSiteSlug } from "@/lib/site-url";
import { cleanText } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";

function isProvider(value: unknown): value is "google" | "apple" {
  return value === "google" || value === "apple";
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const body = (await request.json().catch(() => null)) as {
    site?: string;
    provider?: string;
    email?: string;
    firstName?: string;
  } | null;

  if (!isValidSiteSlug(body?.site || "")) return jsonError("Unknown page.", 404);
  if (!isProvider(body?.provider)) return jsonError("Choose Google or Apple.");
  const email = cleanText(body?.email || "", 120).toLowerCase();
  if (!email.includes("@")) return jsonError("Enter the email on that account.");

  return Response.json({
    ok: true,
    site: body.site,
    provider: body.provider,
    email,
    firstName: firstNameOf(body?.firstName, email),
  });
}
