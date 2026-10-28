import { exportCheckoutHtml, exportHtml, exportLoginHtml } from "@/lib/html-export";
import { requireProject } from "@/lib/project";
import { jsonError, sameOrigin } from "@/lib/security";

export async function GET(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const { project } = await requireProject();
  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  if (page === "login" && project.loginFeature === "none") {
    return jsonError("This page has no login file.", 404);
  }
  if (page === "checkout" && project.checkoutFeature !== "hosted") {
    return jsonError("This page has no checkout file.", 404);
  }

  const html =
    page === "login"
      ? exportLoginHtml(project)
      : page === "checkout"
        ? exportCheckoutHtml(project)
        : await exportHtml(project);
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": "inline; filename=page.html",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
