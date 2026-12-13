import { patternOffersCheckout } from "./checkout";
import { PATTERN_LAYOUTS, patternSkipsAudience } from "./pattern-layout";
import { isGridPattern, shopHasHeadings } from "./shop";
import type { GuideStep, SiteSpec } from "./types";

export const STEPS: GuideStep[] = [
  "purpose",
  "mood",
  "font",
  "name",
  "audience",
  "sections",
  "header",
  "imagery",
  "refine",
  "access",
  "checkout",
  "pricing",
];

export const ALL_STEPS: GuideStep[] = [...STEPS, "complete"];

/** Steps a template does not ask. Grid-led templates skip the audience prompt. */
const OMITTED_STEPS: Partial<Record<string, GuideStep[]>> = Object.fromEntries(
  Object.keys(PATTERN_LAYOUTS)
    .filter((id) => patternSkipsAudience(id))
    .map((id) => [id, ["audience"] as GuideStep[]]),
);

export type StepFlags = {
  checkoutOn?: boolean;
  hasHeaders?: boolean;
};

export function flagsFromSpec(spec?: Pick<SiteSpec, "patternId" | "shop" | "checkoutFeature" | "navKind"> | null): StepFlags {
  return {
    checkoutOn: spec?.checkoutFeature === "hosted",
    hasHeaders: spec ? shopHasHeadings(spec as SiteSpec) : true,
  };
}

export function omittedSteps(patternId?: string | null, flags?: StepFlags): GuideStep[] {
  const extra: GuideStep[] = patternOffersCheckout(patternId) ? [] : ["checkout", "pricing"];
  if (isGridPattern(patternId) && flags?.hasHeaders === false) extra.push("header");
  return [...(OMITTED_STEPS[patternId ?? ""] ?? []), ...extra];
}

export function stepsFor(patternId?: string | null, flags?: StepFlags): GuideStep[] {
  const omitted = new Set(omittedSteps(patternId, flags));
  return STEPS.filter((step) => !omitted.has(step));
}

export const STEP_COPY: Record<
  GuideStep,
  { title: string; prompt: string; hints: string[] }
> = {
  purpose: {
    title: "Purpose",
    prompt: "What page are we making?",
    hints: [
      "SaaS product site",
      "Restaurant",
      "Hotel",
      "Law firm",
      "Photography portfolio",
      "Spa",
    ],
  },
  name: {
    title: "Name",
    prompt: "What is it called? This becomes the wordmark at the top of the page.",
    hints: ["Hearth & Rye", "Northroom", "Sunday Press", "Keep it unnamed for now"],
  },
  audience: {
    title: "Audience",
    prompt: "Who should feel at home here? Neighbors, collectors, travelers, clients?",
    hints: ["Neighbors walking by", "Collectors and collaborators", "Weekend visitors"],
  },
  mood: {
    title: "Mood",
    prompt:
      "How should it feel? Warm and paper-like, dark and quiet, coastal, greenhouse… You can also ask to see background or header examples.",
    hints: [
      "Warm and paper-like",
      "Dark gallery",
      "Luxury dark",
      "Coastal",
      "Greenhouse",
      "Cool and precise",
      "Quiet navy",
      "Soft spa",
      "Kiln and clay",
    ],
  },
  font: {
    title: "Font",
    prompt: "Which font should the page use?",
    hints: [
      "Inter",
      "Inter Tight",
      "Helvetica Neue",
      "Figtree",
      "Newsreader",
      "Georgia",
      "Palatino",
      "Didot",
    ],
  },
  sections: {
    title: "Sections",
    prompt: "What belongs on this page? Click a section in the preview to change it, or add one under a header.",
    hints: [],
  },
  header: {
    title: "Header",
    prompt: "Select your header style",
    hints: ["Centered masthead", "Split banner", "Editorial stack", "Quiet bar"],
  },
  imagery: {
    title: "Imagery",
    prompt:
      "Click the page preview to set a background photo for this page. Each menu page can have its own photo. Hover the page to remove it. Use the cards below to change the page colors.",
    hints: ["Browse backgrounds", "I will add photos next", "Skip images for now"],
  },
  copy: {
    title: "Words",
    prompt:
      "Any lines you want on the page? A headline, a short story, a button label. If you skip this I will write a draft from what you already told me.",
    hints: ["Write a draft for me", "Headline: Open at first light", "Button: Reserve a table"],
  },
  refine: {
    title: "Refine",
    prompt:
      "Describe anything else that should change — a darker mood, a shorter headline, a visit section — and the preview will update.",
    hints: [
      "Make it darker with a serif",
      "Add a visit section",
      "Thicker rules above the sections",
      "Shorter headline",
    ],
  },
  access: {
    title: "Login",
    prompt: "Do you want visitors to sign in on this page?",
    hints: ["No login", "Basic login in the files", "PageBuilder managed login"],
  },
  checkout: {
    title: "Checkout",
    prompt: "Do you want PageBuilder to take payments on this page?",
    hints: ["No checkout", "Add checkout services"],
  },
  pricing: {
    title: "Pricing",
    prompt: "Add a price to each look. Hover a section and choose Add price.",
    hints: [],
  },
  complete: {
    title: "Done",
    prompt: "Your page is ready.",
    hints: [],
  },
};

export function normalizeStep(step: GuideStep): GuideStep {
  return step === "copy" ? "refine" : step;
}

export function nextStep(step: GuideStep, patternId?: string | null, flags?: StepFlags): GuideStep {
  if (step === "complete") return "complete";
  if (step === "copy") return nextStep("refine", patternId, flags);
  if (step === "pricing") return "complete";
  if (step === "checkout" && flags?.checkoutOn === false) return "complete";
  const steps = stepsFor(patternId, flags);
  const index = steps.indexOf(step);
  if (index !== -1) {
    if (index >= steps.length - 1) return "complete";
    const after = steps[index + 1];
    if (step === "checkout" && after === "pricing" && flags?.checkoutOn === false) return "complete";
    return after;
  }
  const canonical = STEPS.indexOf(normalizeStep(step));
  const after = STEPS.slice(canonical + 1).find((item) => steps.includes(item));
  return after ?? "complete";
}

export function previousStep(step: GuideStep, patternId?: string | null, flags?: StepFlags): GuideStep | null {
  if (step === "complete") {
    const steps = stepsFor(patternId, flags);
    return steps[steps.length - 1] ?? "access";
  }
  if (step === "copy") return previousStep("refine", patternId, flags);
  const steps = stepsFor(patternId, flags);
  const index = steps.indexOf(step);
  if (index > 0) return steps[index - 1];
  if (index === 0) return null;
  const canonical = STEPS.indexOf(normalizeStep(step));
  return [...STEPS.slice(0, Math.max(canonical, 0))].reverse().find((item) => steps.includes(item)) ?? null;
}

export function coerceStep(step: GuideStep, patternId?: string | null, flags?: StepFlags): GuideStep {
  if (step === "complete") return "complete";
  const normalized = normalizeStep(step);
  const steps = stepsFor(patternId, flags);
  if (steps.includes(normalized)) return normalized;
  return nextStep(normalized, patternId, flags);
}

export function isGuideStep(value: string): value is GuideStep {
  return ALL_STEPS.includes(value as GuideStep);
}
