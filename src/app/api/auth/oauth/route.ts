import { jsonError } from "@/lib/security";

/** Fake email-entry OAuth was removed. Use GET /api/auth/oauth/google or /apple. */
export async function POST() {
  return jsonError("Continue with Google or Apple from the login page.", 410);
}
