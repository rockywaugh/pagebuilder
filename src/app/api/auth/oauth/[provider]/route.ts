import { startOAuth } from "@/lib/oauth";

export async function GET(request: Request, context: { params: Promise<{ provider: string }> }) {
  const { provider } = await context.params;
  return startOAuth(request, provider);
}
