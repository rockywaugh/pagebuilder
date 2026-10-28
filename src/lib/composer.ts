import { applyBrief, applyRefine, briefApplied, describeBrief, intentForStep, matchHeader } from "./brief";
import { DEFAULT_PAGE_NAME } from "./config";
import { applyExample, EXAMPLES, headerFromExample, searchExamples } from "./examples-catalog";
import { flagsFromSpec, nextStep, normalizeStep, STEP_COPY } from "./guide";
import { stripMarkup } from "./sanitize";
import {
  applyFont,
  applyMood,
  applyPattern,
  applyPatternPalette,
  fontById,
  MARKET_FONTS,
  MARKET_MOODS,
  matchPattern,
  patternById,
} from "./ui-source";
import type {
  ExampleItem,
  FontMood,
  GuideStep,
  HeaderStyle,
  SiteSpec,
  SiteTheme,
} from "./types";

export function blankSpec(): SiteSpec {
  return {
    name: DEFAULT_PAGE_NAME,
    purpose: "",
    audience: "",
    hero: {
      headline: "A page, still on the press",
      subhead: "Answer the prompts on the left. The preview prints here — as an image, not a webpage.",
      cta: "Begin",
    },
    theme: {
      mood: "paper",
      bg: "#f3eadc",
      ink: "#1c1712",
      accent: "#c45c26",
      muted: "#8a7d6d",
      font: "serif",
      headerStyle: "editorial",
      ruleWeight: 1,
    },
    sections: [
      {
        id: "story",
        type: "story",
        title: "The work so far",
        body: "Each answer on the left resets the plate. Nothing here is inspectable HTML.",
      },
    ],
    footer: "Printed by PageBuilder",
    extraPages: {
      about: [
        {
          id: "about-main",
          type: "story",
          title: "About",
          body: "A short note about who this is for and how the work is done.",
        },
      ],
      contact: [
        {
          id: "contact-main",
          type: "visit",
          title: "Visit",
          body: "Hours, a street, and a way to write.",
        },
      ],
    },
  };
}

export type TurnResult = {
  spec: SiteSpec;
  step: GuideStep;
  assistant: string;
  suggestions: string[];
  examples?: ExampleItem[];
  exampleId?: string;
  confident?: boolean;
};

function wantsExamples(text: string): boolean {
  return /\b(examples?|browse|show me|ideas|backgrounds?|header styles?|palettes?)\b/.test(text.toLowerCase());
}

function pickExampleId(text: string): string | null {
  const hay = text.toLowerCase().trim();
  const byId = hay.match(/\b(bg|hdr|pal)-[a-z0-9-]+/);
  if (byId) return byId[0];
  return (
    EXAMPLES.find((item) => hay === item.title.toLowerCase() || hay.includes(item.title.toLowerCase()))?.id ??
    null
  );
}

export function applyUserTurn(
  spec: SiteSpec,
  step: GuideStep,
  raw: string,
  options?: { advance?: boolean; fromHint?: boolean; skip?: boolean },
): TurnResult {
  const text = stripMarkup(raw);
  step = normalizeStep(step);
  if (options?.skip || /^skip$/i.test(text)) {
    if (step === "refine") {
      const next = options?.advance === false ? step : nextStep(step, spec.patternId, flagsFromSpec(spec));
      return {
        spec,
        step: next,
        assistant: next === "access" ? STEP_COPY.access.prompt : STEP_COPY.refine.prompt,
        suggestions: STEP_COPY[next].hints,
        confident: true,
      };
    }
    if (step === "access") {
      const next = options?.advance === false ? step : nextStep(step, spec.patternId, flagsFromSpec(spec));
      return {
        spec: { ...spec, showLogin: false },
        step: next,
        assistant: STEP_COPY[next].prompt,
        suggestions: STEP_COPY[next].hints,
        confident: true,
      };
    }
    if (step === "checkout") {
      const next = options?.advance === false ? step : nextStep(step, spec.patternId, { checkoutOn: false });
      return {
        spec: { ...spec, checkoutFeature: "none" },
        step: next,
        assistant: STEP_COPY[next].prompt,
        suggestions: STEP_COPY[next].hints,
        confident: true,
      };
    }
    const next = options?.advance === false ? step : nextStep(step, spec.patternId, flagsFromSpec(spec));
    return {
      spec,
      step: next,
      assistant: STEP_COPY[next].prompt,
      suggestions: STEP_COPY[next].hints,
      confident: true,
    };
  }
  const exampleId = step === "refine" ? null : pickExampleId(text);
  if (exampleId) {
    const header = step === "header" ? headerFromExample(exampleId) : undefined;
    const theme = applyExample(spec.theme, exampleId);
    const next: SiteSpec = {
      ...spec,
      theme: header ? { ...theme, headerStyle: header } : theme,
    };
    return {
      spec: next,
      step: options?.advance === false ? step : step === "imagery" ? nextStep(step, spec.patternId, flagsFromSpec(spec)) : step,
      assistant: `Using ${exampleId.replace("-", " ")}. The plate is reprinting on the right.`,
      suggestions: STEP_COPY[options?.advance === false || step !== "imagery" ? step : nextStep(step, spec.patternId, flagsFromSpec(spec))].hints,
      exampleId,
      confident: true,
    };
  }

  if (wantsExamples(text) && step !== "refine") {
    const found = searchExamples(text);
    const examples = Array.isArray(found) ? found : [];
    return {
      spec,
      step,
      assistant: Array.isArray(found)
        ? "Here are vetted examples from our library — not a raw web scrape. Choose one by name, or keep talking."
        : found.error,
      suggestions: STEP_COPY[step].hints,
      examples,
      confident: true,
    };
  }

  let nextSpec = { ...spec, theme: { ...spec.theme }, hero: { ...spec.hero } };
  let next: GuideStep = nextStep(step, spec.patternId, flagsFromSpec(spec));
  let assistant = "";

  switch (step) {
    case "purpose": {
      const match = matchPattern(text);
      nextSpec = applyPattern(nextSpec, match.pattern);
      if (match.score < 1) {
        assistant = `PageBuilder only composes from professional site systems in the library. Closest match: ${match.pattern.name} (${match.pattern.market}). Confirm that name, or pick another from the suggestions.`;
        next = "purpose";
      } else {
        assistant = `Using ${match.pattern.name} — ${match.pattern.market}. ${match.pattern.look}`;
        next = "purpose";
      }
      return {
        spec: nextSpec,
        step: "purpose",
        assistant,
        suggestions:
          match.score < 1
            ? [match.pattern.name, ...match.alternates.map((item) => item.name)]
            : STEP_COPY.purpose.hints,
        confident: true,
      };
    }
    case "header": {
      const header = matchHeader(text);
      if (header) {
        nextSpec.theme = { ...nextSpec.theme, headerStyle: header };
        assistant = `${headerLabel(header)} is on the page.`;
      } else {
        assistant = "Choose a header style from the cards.";
        next = "header";
      }
      break;
    }
    case "refine": {
      const refined = applyRefine(nextSpec, text);
      nextSpec = refined.spec;
      assistant = refined.applied
        ? refined.summary
          ? `${refined.summary} is on the plate.`
          : "The preview updated from that note."
        : "The preview will update from that note.";
      next = "refine";
      return {
        spec: nextSpec,
        step: "refine",
        assistant,
        suggestions: STEP_COPY.refine.hints,
        confident: refined.applied,
      };
    }
    case "name":
    case "audience":
    case "sections":
    case "imagery": {
      const intent = intentForStep(step, text);
      nextSpec = applyBrief(nextSpec, intent);
      const summary = describeBrief(intent);
      if (step === "name" && intent.name && !summary.replace(`“${intent.name}”`, "").trim()) {
        assistant =
          next === "audience"
            ? `“${nextSpec.name}” is on the masthead. Who is this for?`
            : `“${nextSpec.name}” is on the masthead.`;
      } else if (step === "audience" && intent.audience && !describeBrief({ ...intent, audience: undefined })) {
        assistant = "Who it is for is set. How should the page feel?";
      } else if (step === "imagery" && !briefApplied(intent)) {
        assistant = "Imagery notes are in. Describe any last changes, or skip.";
      } else if (summary) {
        assistant = `${summary} is on the plate.`;
      } else {
        assistant = "The plate is reprinting from that note.";
      }
      break;
    }
    case "font": {
      const font = MARKET_FONTS.find(
        (item) =>
          item.name.toLowerCase() === text.toLowerCase() ||
          text.toLowerCase().includes(item.name.toLowerCase()),
      );
      if (font) {
        nextSpec = applyFont(nextSpec, font);
        assistant = `${font.name} is on the page.`;
      } else {
        assistant = "Choose a typeface from the library — Inter, Helvetica Neue, Newsreader, Palatino…";
      }
      next = "font";
      break;
    }
    case "mood": {
      const mood = MARKET_MOODS.find(
        (item) => item.name.toLowerCase() === text.toLowerCase() || text.toLowerCase().includes(item.name.toLowerCase()),
      );
      if (mood) {
        nextSpec = applyMood(nextSpec, mood);
        assistant = `${mood.name} is on the page.`;
        next = "mood";
        break;
      }
      const match = matchPattern(text);
      nextSpec = applyPatternPalette(nextSpec, match.pattern);
      if (match.pattern.id && nextSpec.patternId && match.score >= 1) {
        nextSpec.patternId = match.pattern.id;
      }
      assistant =
        match.score < 1
          ? `That mood is not in the library. Applied the closest system: ${match.pattern.name}.`
          : `Mood from ${match.pattern.name}.`;
      next = "mood";
      break;
    }
    case "access":
    case "checkout":
    case "pricing":
    case "complete":
      next = step;
      assistant = STEP_COPY[step].prompt;
      break;
    default:
      assistant = STEP_COPY[next].prompt;
  }

  if (options?.advance === false) {
    next = step;
  }

  return {
    spec: nextSpec,
    step: next,
    assistant: assistant || STEP_COPY[next].prompt,
    suggestions: STEP_COPY[next === step ? step : next].hints,
    confident: true,
  };
}

export function applyAiPatch(
  spec: SiteSpec,
  patch: Partial<SiteSpec> & { theme?: Partial<SiteTheme>; patternId?: string },
): SiteSpec {
  const merged: SiteSpec = {
    ...spec,
    ...patch,
    hero: { ...spec.hero, ...patch.hero },
    theme: { ...spec.theme, ...patch.theme },
    sections: patch.sections ?? spec.sections,
    extraPages: patch.extraPages ?? spec.extraPages,
  };
  const pattern = patternById(patch.patternId || merged.patternId);
  return pattern ? applyPattern(merged, pattern) : merged;
}

export function applyRefinePatch(
  spec: SiteSpec,
  patch: Partial<SiteSpec> & { theme?: Partial<SiteTheme> },
): SiteSpec {
  const sections = Array.isArray(patch.sections)
    ? patch.sections.map((section, index) => ({
        id: spec.sections[index]?.id || section.id,
        type: section.type || spec.sections[index]?.type || "story",
        title: (section.title || spec.sections[index]?.title || "New section").slice(0, 48),
        body: (section.body || spec.sections[index]?.body || "").slice(0, 400),
        imageId: section.imageId || spec.sections[index]?.imageId,
      }))
    : spec.sections;
  return {
    ...spec,
    ...patch,
    hero: { ...spec.hero, ...patch.hero },
    theme: {
      ...spec.theme,
      ...patch.theme,
      headerStyle: patch.theme?.headerStyle ?? spec.theme.headerStyle,
    },
    sections,
    extraPages: patch.extraPages ?? spec.extraPages,
    footer: patch.footer ?? spec.footer,
  };
}

function quoteFontStack(stack: string): string {
  return stack
    .split(",")
    .map((part) => {
      const name = part.trim();
      if (!name) return "";
      if (/^["'].*["']$/.test(name) || /^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/i.test(name)) {
        return name;
      }
      if (/[^a-zA-Z0-9-]/.test(name)) return `'${name.replace(/'/g, "\\'")}'`;
      return name;
    })
    .filter(Boolean)
    .join(", ");
}

export function fontStack(spec: Pick<SiteSpec, "theme" | "fontId"> | FontMood): string {
  if (typeof spec !== "string") {
    const named = fontById(spec.fontId);
    if (named) {
      const stack = quoteFontStack(named.stack);
      return named.id === "inter-tight" ? `var(--font-inter-tight), ${stack}` : stack;
    }
    spec = spec.theme.font;
  }
  if (spec === "sans") return quoteFontStack("Figtree, Helvetica Neue, Helvetica, sans-serif");
  if (spec === "display") return quoteFontStack("Didot, Fraunces, Georgia, serif");
  return quoteFontStack("Newsreader, Georgia, serif");
}

export function headerLabel(style: HeaderStyle): string {
  return {
    centered: "Centered masthead",
    split: "Split banner",
    editorial: "Editorial stack",
    minimal: "Quiet bar",
  }[style];
}
