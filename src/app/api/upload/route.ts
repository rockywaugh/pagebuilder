import { LIMITS } from "@/lib/config";
import { inspectImage, inspectLogo } from "@/lib/image-policy";
import { moderateImage } from "@/lib/moderation";
import { requireProject } from "@/lib/project";
import { toPublic } from "@/lib/public-project";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { newId } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import {
  assignPageBackground,
  clearPageBackground,
  detachBackgroundAsset,
  pageUsesBackground,
} from "@/lib/page-background";
import { isShopPage, setShopItems, shopItems, withShop } from "@/lib/shop";
import { entitlementsFor, deleteUpload, listProjectsForOwner, saveProject, saveUpload } from "@/lib/store";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const limited = rateLimit(clientKey(request, "upload"), LIMITS.uploadsPerHour);
  if (!limited.ok) {
    return jsonError("Too many uploads. Try again later.", 429);
  }

  const { user, project } = await requireProject();
  if (!user) {
    return jsonError("Create an account to add photos.", 401, { needsAuth: true });
  }
  const pages = await listProjectsForOwner(user.id);
  const entitlement = entitlementsFor(user, project, pages.length || 1);
  if (project.assets.length >= entitlement.imageLimit) {
    if (!entitlement.membership) {
      return jsonError(
        `Free accounts can add ${LIMITS.freeImageLimit} photos. Start a membership to add more.`,
        402,
        { needsMembership: true },
      );
    }
    return jsonError("This page already has the maximum number of photos.");
  }

  const form = await request.formData();
  const file = form.get("file");
  const categoryRaw = String(form.get("category") || "");
  const itemId = String(form.get("itemId") || "");
  const role = String(form.get("role") || "");
  const pageId = String(form.get("pageId") || "home");
  const logoUpload = role === "logo";
  const shopUpload = isShopPage(categoryRaw);
  if (!(file instanceof File)) return jsonError("Drop a photo file.");
  if (shopUpload) {
    const categoryItems = shopItems(withShop(project.spec), categoryRaw);
    const filled = categoryItems.filter((item) => item.imageId).length;
    const replacing = categoryItems.some((item) => item.id === itemId && item.imageId);
    if (!replacing && filled >= LIMITS.shopImagesPerCategory) {
      return jsonError(`A category can hold ${LIMITS.shopImagesPerCategory} photos.`);
    }
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const checked = logoUpload ? await inspectLogo(bytes, file.name) : await inspectImage(bytes, file.name);
  if (!checked.ok) return jsonError(checked.reason);

  const moderated = await moderateImage(checked.webp, "image/webp");
  if (!moderated.ok) return jsonError(moderated.reason);

  const assetId = newId("img");
  await saveUpload(project.id, assetId, checked.webp);
  project.assets.push({
    id: assetId,
    filename: file.name.replace(/[^\w.\-]+/g, "").slice(0, 80),
    mime: "image/webp",
    width: checked.width,
    height: checked.height,
    bytes: checked.webp.byteLength,
    role: logoUpload ? "logo" : shopUpload ? "photo" : "background",
    createdAt: new Date().toISOString(),
  });
  if (shopUpload) {
    const ready = withShop(project.spec);
    const items = shopItems(ready, categoryRaw);
    const index = items.findIndex((item) => item.id === itemId);
    const nextItems =
      index === -1
        ? [...items, { id: itemId || newId("itm"), imageId: assetId }]
        : items.map((item, i) => (i === index ? { ...item, imageId: assetId } : item));
    project.spec = setShopItems(ready, categoryRaw, nextItems);
  } else if (logoUpload) {
    project.spec.logoAssetId = assetId;
  } else {
    project.spec = assignPageBackground(project.spec, pageId || "home", assetId);
  }
  project.previewRevision += 1;
  await saveProject(project);

  return Response.json({
    project: await toPublic(project, user, {
      suggestions: ["Add another photo", "Browse backgrounds", "Continue"],
    }),
    assetId,
  });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const body = (await request.json().catch(() => null)) as {
    assetId?: string;
    restoreAssetId?: string;
    pageId?: string;
  } | null;
  if (!body?.assetId) return jsonError("Choose a photo to remove.");

  const { user, project } = await requireProject();
  const assetId = body.assetId;
  if (!project.assets.some((asset) => asset.id === assetId)) {
    return jsonError("That photo is no longer on the page.");
  }

  const restore =
    body.restoreAssetId && project.assets.some((asset) => asset.id === body.restoreAssetId)
      ? body.restoreAssetId
      : undefined;
  const wasBackground =
    project.assets.find((asset) => asset.id === assetId)?.role === "background" ||
    pageUsesBackground(project.spec, assetId);
  const pageId =
    body.pageId ||
    (project.spec.backgroundAssetId === assetId
      ? "home"
      : Object.entries(project.spec.pageBackgrounds ?? {}).find(([, id]) => id === assetId)?.[0]);
  if (pageId) {
    project.spec = clearPageBackground(project.spec, pageId, restore);
  }
  if (wasBackground && !restore) {
    project.spec = detachBackgroundAsset(project.spec, assetId);
  }
  const stillUsed =
    pageUsesBackground(project.spec, assetId) ||
    project.spec.logoAssetId === assetId ||
    project.spec.sections.some((section) => section.imageId === assetId) ||
    Object.values(project.spec.shop?.categories ?? {}).some((items) => items.some((item) => item.imageId === assetId));
  if (!stillUsed) {
    await deleteUpload(project.id, assetId);
    project.assets = project.assets.filter((asset) => asset.id !== assetId);
  }
  project.previewRevision += 1;
  await saveProject(project);

  return Response.json({
    project: await toPublic(project, user),
  });
}
