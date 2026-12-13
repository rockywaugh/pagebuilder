import { oauthProviderConfigured } from "@/lib/oauth";

export async function GET() {
  return Response.json({
    google: oauthProviderConfigured("google"),
    apple: oauthProviderConfigured("apple"),
  });
}
