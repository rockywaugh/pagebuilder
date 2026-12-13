export type OauthErrorCode = "denied" | "unconfigured" | "email" | "failed";

export function oauthErrorMessage(code: string | null) {
  if (code === "denied") return "Sign-in was cancelled.";
  if (code === "unconfigured") {
    return "Google and Apple sign-in are not configured on this server yet.";
  }
  if (code === "email") return "That provider did not share an email we can attach to an account.";
  if (code === "failed") return "Could not complete sign-in. Try Google, Apple, or email again.";
  return "";
}
