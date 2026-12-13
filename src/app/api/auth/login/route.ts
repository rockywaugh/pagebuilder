import { verifyPassword, writeSession } from "@/lib/auth";
import { requireProject } from "@/lib/project";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import { findUserByEmail, listProjectsForOwner, saveProject } from "@/lib/store";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);
  const limited = rateLimit(clientKey(request, "login"), 30);
  if (!limited.ok) return jsonError("Too many sign-in attempts. Wait, then try again.", 429);

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  const email = cleanText(body?.email || "", 120).toLowerCase();
  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(body?.password || "", user.passwordHash))) {
    if (user?.oauthGoogleSub || user?.oauthAppleSub) {
      return jsonError("This account uses Google or Apple. Continue with that button.");
    }
    return jsonError("Email or password is wrong.");
  }

  const { project, session } = await requireProject();
  if (!project.ownerId) {
    project.ownerId = user.id;
    await saveProject(project);
  }

  const owned = await listProjectsForOwner(user.id);
  const activeId = owned[0]?.id || project.id;

  await writeSession({
    sub: user.id,
    guestId: session.guestId,
    projectId: activeId,
    email: user.email,
  });

  return Response.json({ ok: true, email: user.email });
}
