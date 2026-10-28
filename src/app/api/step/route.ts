import { coerceStep, flagsFromSpec, isGuideStep, normalizeStep } from "@/lib/guide";
import { requireProject } from "@/lib/project";
import { toPublic } from "@/lib/public-project";
import { jsonError, sameOrigin } from "@/lib/security";
import { saveProject } from "@/lib/store";

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const body = (await request.json().catch(() => null)) as { step?: string } | null;
  if (!body?.step || !isGuideStep(body.step)) {
    return jsonError("Choose a topic from the list.");
  }

  const { user, project } = await requireProject();
  if (project.step === body.step) {
    return Response.json({ project: await toPublic(project, user) });
  }

  project.step = coerceStep(normalizeStep(body.step), project.spec.patternId, flagsFromSpec(project.spec));
  await saveProject(project);

  return Response.json({
    project: await toPublic(project, user),
  });
}
