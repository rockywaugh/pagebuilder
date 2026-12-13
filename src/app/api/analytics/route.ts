import { summarizeSites, usageChargeUsd, viewsForOwnerSince } from "@/lib/analytics-db";
import { currentUser } from "@/lib/auth";
import { PRICES } from "@/lib/config";
import { jsonError } from "@/lib/security";
import { listProjectsForOwner } from "@/lib/store";

export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError("Create an account to view analytics.", 401);

  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sinceIso = since.toISOString();
  const owned = await listProjectsForOwner(user.id);
  const sites = owned.map((project) => project.publishedSlug).filter((slug): slug is string => !!slug);
  const summaries = summarizeSites(sites, sinceIso);
  const views = viewsForOwnerSince(user.id, monthStart());
  const member =
    !!user.membership && (!user.membershipUntil || new Date(user.membershipUntil) > new Date());

  return Response.json({
    includedViews: PRICES.includedViewsPerMonth,
    overagePerThousandUsd: PRICES.overagePerThousandUsd,
    checkoutFeeRate: PRICES.checkoutFeeRate,
    viewsThisMonth: views,
    overageUsd: usageChargeUsd(views, member),
    sites: summaries,
  });
}

function monthStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
