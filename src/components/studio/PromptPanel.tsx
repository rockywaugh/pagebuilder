"use client";

import { useEffect, useRef, useState } from "react";
import { ExampleDrawer } from "./ExampleDrawer";
import { ImageAttachButton, uploadStudioImage } from "./ImageDropzone";
import { AccessPanel } from "./AccessPanel";
import { CheckoutPanel } from "./CheckoutPanel";
import { YourPagesButton } from "./YourPagesButton";
import { suggestionsForEdit, type SectionEdit } from "@/lib/compose-pages";
import { LIMITS } from "@/lib/config";
import { nextStep, previousStep, STEP_COPY } from "@/lib/guide";
import { patternMenuNames } from "@/lib/pattern-layout";
import { isShopPage, NAV_TAB_MAX } from "@/lib/shop";
import type { ExampleItem, GuideStep } from "@/lib/types";
import type { PublicProject } from "@/lib/public-project";

export function PromptPanel({
  project,
  onProject,
  error,
  signedIn,
  onAuth,
  showYourPages = false,
  openingPages = false,
  onYourPages,
  sectionEdit = null,
  onSectionEdit,
  onNeedAuth,
  onNeedMembership,
  composePage = "home",
}: {
  project: PublicProject;
  onProject: (project: PublicProject) => void;
  error: string;
  signedIn: boolean;
  onAuth: () => Promise<void> | void;
  showYourPages?: boolean;
  openingPages?: boolean;
  onYourPages?: () => void;
  sectionEdit?: SectionEdit | null;
  onSectionEdit?: (edit: SectionEdit | null) => void;
  onNeedAuth?: () => void;
  onNeedMembership?: () => void;
  composePage?: string;
}) {
  const [draft, setDraft] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [localError, setLocalError] = useState("");
  const [dropOver, setDropOver] = useState(false);
  const [examples, setExamples] = useState<ExampleItem[]>(project.examples ?? []);
  const [sectionCommitted, setSectionCommitted] = useState(false);
  const [headerBaseline, setHeaderBaseline] = useState(project.headerStyle);
  const [imageryBaselines, setImageryBaselines] = useState<Record<string, string>>(project.pageBackgroundIds ?? {});
  const [imageryExampleBaseline, setImageryExampleBaseline] = useState(project.selectedExampleId ?? "");
  const headerVisitRef = useRef("");
  const imageryVisitRef = useRef("");
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const current = STEP_COPY[project.step];
  const imageStep = project.step === "imagery";
  const headerStep = project.step === "header";
  const sectionsStep = project.step === "sections";
  const pricingStep = project.step === "pricing";
  const slotStep = sectionsStep || pricingStep;
  const shopCompose = !!project.compose.shop?.some((entry) => entry.category === composePage);
  const captionEdit = slotStep && sectionEdit?.kind === "image" && sectionEdit.focus === "caption" && sectionEdit.mode !== "remove";
  const headingEdit = slotStep && sectionEdit?.kind === "image" && sectionEdit.focus === "heading";
  const navEdit = slotStep && sectionEdit?.kind === "nav";
  const priceEdit = slotStep && sectionEdit?.kind === "image" && sectionEdit.focus === "price";
  const sizesEdit = slotStep && sectionEdit?.kind === "image" && sectionEdit.focus === "sizes";
  const addingSizes = sizesEdit && sectionEdit?.mode === "edit";
  const addingNav = navEdit && sectionEdit?.mode === "add";
  const removingPrice = slotStep && sectionEdit?.mode === "remove" && sectionEdit.focus === "price";
  const removingCaption = slotStep && sectionEdit?.mode === "remove" && sectionEdit.focus === "caption";
  const removingSizes = slotStep && sectionEdit?.mode === "remove" && sectionEdit.focus === "sizes";
  const removingNav = navEdit && sectionEdit?.mode === "remove" && sectionEdit.focus !== "reset";
  const resettingNav = navEdit && sectionEdit?.mode === "remove" && sectionEdit.focus === "reset";
  const imageEdit = slotStep && sectionEdit?.kind === "image" && !captionEdit && !headingEdit && !priceEdit && !sizesEdit && !removingPrice && !removingCaption && !removingSizes;
  const headerVisit = headerStep ? `${project.id}:header` : "";
  const imageryVisit = imageStep ? `${project.id}:imagery` : "";
  const baseline =
    project.step === "name"
      ? project.placeholderName
        ? ""
        : project.pageName
      : project.step === "audience"
        ? project.audience || ""
        : "";
  const unchangedPrefill =
    (project.step === "name" || project.step === "audience") &&
    draft.trim() === baseline.trim() &&
    baseline.trim() !== "";
  const unchangedHeader = headerStep && project.headerStyle === headerBaseline;
  const openingBackgroundId =
    project.pageBackgroundIds?.home ?? project.pageBackgroundIds?.shop ?? project.backgroundAssetId ?? "";
  const currentBackgroundId =
    project.pageBackgroundIds?.[composePage] ??
    (composePage === "home" || composePage === "shop" ? openingBackgroundId : "") ??
    "";
  const imageryPhotoDirty = imageStep && currentBackgroundId !== (imageryBaselines[composePage] ?? "");
  const imageryExampleDirty = imageStep && (project.selectedExampleId ?? "") !== imageryExampleBaseline;
  const imageryDirty = imageryPhotoDirty || imageryExampleDirty;
  const refineStep = project.step === "refine";
  const canSkip =
    refineStep ||
    (imageStep && !imageryDirty) ||
    (sectionsStep && !sectionEdit) ||
    (pricingStep && !sectionEdit) ||
    unchangedPrefill ||
    unchangedHeader;
  const hasDraft = Boolean(draft.trim());
  const hasSectionDraft =
    sectionEdit?.kind === "footer" ? hasDraft : Boolean(draft.trim() || draftTitle.trim());
  const patternId = project.pattern?.id;
  const hasHeaders = project.compose.shop
    ? project.compose.shop.some((entry) => entry.items.some((item) => !!item.heading))
    : true;
  const stepFlags = { hasHeaders, checkoutOn: project.checkoutFeature === "hosted" };
  const prior = previousStep(project.step, patternId, stepFlags);
  const removing = slotStep && sectionEdit?.mode === "remove" && !removingPrice;
  const sectionHints = sectionsStep ? suggestionsForEdit(sectionEdit) : [];
  const navTabEdit = navEdit && sectionEdit?.mode === "edit" && sectionEdit?.itemId != null;
  const showInput =
    !headerStep &&
    ((!sectionsStep && !pricingStep) ||
      (!!sectionEdit && !removing && !addingSizes && !addingNav && (sectionEdit.kind !== "nav" || navTabEdit)));
  const removeTitle =
    removingNav
      ? sectionEdit?.sectionId || "this page"
      : removing && sectionEdit?.sectionId
        ? project.compose.pages.find((page) => page.id === sectionEdit.pageId)?.sections.find(
            (section) => section.id === sectionEdit.sectionId,
          )?.title
        : undefined;
  const defaultMenuNames =
    patternMenuNames(patternId);
  const submitLabel = slotStep
    ? resettingNav
      ? "Reset"
      : removing || removingPrice
      ? "Remove"
      : imageEdit
        ? "Done"
        : captionEdit || headingEdit || priceEdit || navEdit
          ? "Done"
          : sectionEdit?.mode === "add"
            ? "Add"
            : sectionEdit
              ? "Update"
              : pricingStep
                ? "Done"
                : sectionCommitted
                  ? "Submit"
                  : "Skip"
    : canSkip && (!hasDraft || unchangedPrefill || unchangedHeader)
      ? "Skip"
      : "Submit";
  const submitDisabled =
    busy ||
    (slotStep && !!sectionEdit && !removing && !removingPrice && !imageEdit && !hasSectionDraft) ||
    (!slotStep && !headerStep && !imageStep && !hasDraft && !canSkip);
  const promptText =
    shopCompose && sectionsStep && !sectionEdit
      ? "What belongs on this page? Click a slot in the preview to add a photo of a look. Hover a section to add optional text under the photo."
      : shopCompose && headingEdit
        ? "Write the header that should appear above this photo, then click Done."
        : resettingNav
          ? `Reset the menu to ${defaultMenuNames}?`
          : removingNav
            ? `Remove “${removeTitle}” from the menu?`
          : navEdit
          ? navTabEdit
            ? "Change this page name. Keep it short so the other names still have room."
            : addingNav
              ? "Adding a page to the menu…"
              : "Click a page name in the preview to rename it."
      : shopCompose && removingCaption
        ? "Remove the text under this photo?"
      : shopCompose && captionEdit
        ? "Write the line that should appear under this photo, then click Done."
      : shopCompose && removingSizes
        ? "Remove the size selector from this look?"
      : shopCompose && addingSizes
        ? "Adding a size selector under this look…"
        : shopCompose && (priceEdit || removingPrice)
          ? "Set a price for this look, or remove it."
          : shopCompose && imageEdit
        ? "Drop a photo into this slot. Looks are sized three or four across on larger screens."
        : current.prompt;

  useEffect(() => {
    if (headerVisitRef.current !== headerVisit) {
      headerVisitRef.current = headerVisit;
      if (headerStep) setHeaderBaseline(project.headerStyle);
    }
    if (imageryVisitRef.current !== imageryVisit) {
      imageryVisitRef.current = imageryVisit;
      if (imageStep) {
        setImageryBaselines({
          ...(project.pageBackgroundIds ?? {}),
          home: project.pageBackgroundIds?.home ?? project.backgroundAssetId ?? "",
          shop:
            project.pageBackgroundIds?.shop ??
            project.pageBackgroundIds?.home ??
            project.backgroundAssetId ??
            "",
        });
        setImageryExampleBaseline(project.selectedExampleId ?? "");
      }
    }
  }, [headerVisit, imageryVisit, headerStep, imageStep, project.headerStyle, project.pageBackgroundIds, project.backgroundAssetId, project.selectedExampleId]);

  useEffect(() => {
    if (project.examples?.length) setExamples(project.examples);
    else if (project.step !== "imagery" && project.step !== "header") setExamples([]);
  }, [project.examples, project.step]);

  useEffect(() => {
    if (project.step === "name") {
      setDraft(project.placeholderName ? "" : project.pageName);
      return;
    }
    if (project.step === "audience") {
      setDraft(project.audience || "");
      return;
    }
    setDraft("");
    setSectionCommitted(false);
  }, [project.step, project.id]);

  useEffect(() => {
    if (!slotStep) return;
    if (!sectionEdit) {
      setDraft("");
      setDraftTitle("");
      return;
    }
    if (sectionEdit.mode === "remove" && !removingPrice) {
      setDraft("");
      setDraftTitle("");
      return;
    }
    if (sectionEdit.kind === "image") {
      const shopPage = project.compose.shop?.find((entry) => entry.category === sectionEdit.pageId);
      const item = shopPage?.items.find((look) => look.id === (sectionEdit.itemId || sectionEdit.sectionId));
      setDraftTitle("");
      if (sectionEdit.focus === "caption") setDraft(item?.caption || "");
      else if (sectionEdit.focus === "heading") setDraft(item?.heading || "");
      else if (sectionEdit.focus === "price") {
        setDraft(item?.priceCents ? (item.priceCents / 100).toFixed(2) : "");
      } else setDraft("");
      if (sectionEdit.focus === "caption" || sectionEdit.focus === "heading" || sectionEdit.focus === "price") {
        window.requestAnimationFrame(() => inputRef.current?.focus());
      }
      return;
    }
    if (sectionEdit.kind === "nav") {
      if (sectionEdit.mode === "add") {
        setDraft("");
        setDraftTitle("");
        return;
      }
      const index = Number(sectionEdit.itemId);
      setDraftTitle("");
      setDraft(project.compose.navTabs[index] || sectionEdit.sectionId || "");
      window.requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    if (sectionEdit.mode === "add") {
      setDraftTitle("New section");
      setDraft("A short note about this part of the page.");
      window.requestAnimationFrame(() => titleRef.current?.focus());
      return;
    }
    if (sectionEdit.kind === "footer") {
      setDraftTitle("");
      setDraft(project.compose.footer);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      const page = project.compose.pages.find((item) => item.id === sectionEdit.pageId);
      const section = page?.sections.find((item) => item.id === sectionEdit.sectionId);
      setDraftTitle(section?.title ?? "");
      setDraft(section?.body ?? "");
      window.requestAnimationFrame(() => titleRef.current?.focus());
    }
  }, [slotStep, sectionEdit?.pageId, sectionEdit?.mode, sectionEdit?.kind, sectionEdit?.sectionId, sectionEdit?.afterId, sectionEdit?.focus, sectionEdit?.itemId]);

  useEffect(() => {
    if (!addingSizes && !addingNav) return;
    let cancelled = false;
    void (async () => {
      setBusy(true);
      setLocalError("");
      try {
        const response = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            addingNav
              ? { action: "add", pageId: sectionEdit?.pageId, kind: "nav" }
              : {
                  action: "update",
                  pageId: sectionEdit?.pageId,
                  sectionId: sectionEdit?.sectionId,
                  itemId: sectionEdit?.itemId,
                  focus: "sizes",
                },
          ),
        });
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok || !data.project) {
          setLocalError(data.error || "That could not be added.");
          return;
        }
        onProject(data.project);
        if (addingNav) {
          const tabs = data.project.compose.navTabs ?? [];
          const pages = data.project.compose.navPageIds ?? [];
          const last = Math.max(0, tabs.length - 1);
          onSectionEdit?.({
            pageId: pages[last] || sectionEdit?.pageId || pages[0],
            mode: "edit",
            kind: "nav",
            itemId: String(last),
            sectionId: tabs[last],
          });
        } else {
          onSectionEdit?.(null);
        }
      } catch {
        if (!cancelled) setLocalError("That could not be added.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addingSizes, addingNav, sectionEdit?.pageId, sectionEdit?.itemId, sectionEdit?.sectionId, sectionEdit?.kind, sectionEdit?.mode, sectionEdit?.focus]);

  useEffect(() => {
    const node = threadRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [project.step, busy, pending, current.prompt]);

  async function goToStep(step: GuideStep) {
    const response = await fetch("/api/step", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step }),
    });
    const data = await response.json();
    if (!response.ok) {
      setLocalError(data.error || "Could not continue.");
      return false;
    }
    onProject(data.project);
    setExamples(data.project.examples ?? []);
    return true;
  }

  function cancelSectionEdit() {
    setDraft("");
    setDraftTitle("");
    setLocalError("");
    onSectionEdit?.(null);
  }

  async function removeSection() {
    if (!sectionEdit || sectionEdit.mode !== "remove") return;
    if (!resettingNav && !sectionEdit.sectionId) return;
    if (resettingNav) {
      setBusy(true);
      setPending("Reset");
      setLocalError("");
      try {
        const response = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            pageId: sectionEdit.pageId,
            kind: "nav",
            focus: "reset",
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.project) {
          setLocalError(data.error || "The menu could not be reset.");
          return;
        }
        onProject(data.project);
        cancelSectionEdit();
      } catch {
        setLocalError("The menu could not be reset.");
      } finally {
        setBusy(false);
        setPending("");
      }
      return;
    }
    if (removingNav) {
      setBusy(true);
      setPending("Remove");
      setLocalError("");
      try {
        const response = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "remove",
            pageId: sectionEdit.pageId,
            kind: "nav",
            itemId: sectionEdit.itemId,
            tabIndex: Number(sectionEdit.itemId),
            sectionId: sectionEdit.sectionId,
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.project) {
          setLocalError(data.error || "That page could not be removed.");
          return;
        }
        onProject(data.project);
        cancelSectionEdit();
      } catch {
        setLocalError("That page could not be removed.");
      } finally {
        setBusy(false);
        setPending("");
      }
      return;
    }
    if (removingCaption || removingSizes) {
      setBusy(true);
      setPending("Remove");
      setLocalError("");
      try {
        const response = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            pageId: sectionEdit.pageId,
            sectionId: sectionEdit.sectionId,
            itemId: sectionEdit.itemId,
            focus: removingSizes ? "sizes" : "caption",
            clear: true,
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.project) {
          setLocalError(data.error || "That could not be removed.");
          return;
        }
        onProject(data.project);
        cancelSectionEdit();
      } catch {
        setLocalError("That could not be removed.");
      } finally {
        setBusy(false);
        setPending("");
      }
      return;
    }
    if (removingPrice) {
      setBusy(true);
      setPending("Remove");
      setLocalError("");
      try {
        const response = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            pageId: sectionEdit.pageId,
            sectionId: sectionEdit.sectionId,
            itemId: sectionEdit.itemId,
            focus: "price",
            clear: true,
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.project) {
          setLocalError(data.error || "That price could not be removed.");
          return;
        }
        onProject(data.project);
        cancelSectionEdit();
      } catch {
        setLocalError("That price could not be removed.");
      } finally {
        setBusy(false);
        setPending("");
      }
      return;
    }
    setBusy(true);
    setPending("Remove");
    setLocalError("");
    try {
      const response = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove",
          pageId: sectionEdit.pageId,
          sectionId: sectionEdit.sectionId,
          itemId: sectionEdit.itemId,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.project) {
        setLocalError(data.error || "That section could not be removed.");
        return;
      }
      onProject(data.project);
      setSectionCommitted(true);
      cancelSectionEdit();
    } catch {
      setLocalError("That section could not be removed.");
    } finally {
      setBusy(false);
      setPending("");
    }
  }

  async function saveSection() {
    if (!sectionEdit || (imageEdit && !captionEdit && !headingEdit && !priceEdit) || !hasSectionDraft) return;
    setBusy(true);
    setPending(sectionEdit.mode === "add" ? "Add" : "Update");
    setLocalError("");
    try {
      const response = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: sectionEdit.mode === "add" ? "add" : "update",
          pageId: sectionEdit.pageId,
          sectionId: sectionEdit.sectionId,
          afterId: sectionEdit.afterId,
          kind: sectionEdit.kind,
          focus: captionEdit ? "caption" : headingEdit ? "heading" : priceEdit ? "price" : undefined,
          tabIndex: navEdit ? Number(sectionEdit.itemId) : undefined,
          title: captionEdit || headingEdit || priceEdit || navEdit ? draft : draftTitle,
          bodyText: draft,
          text: draft,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.project) {
        setLocalError(data.error || "That could not be used.");
        return;
      }
      onProject(data.project);
      setSectionCommitted(true);
      setDraft("");
      setDraftTitle("");
      onSectionEdit?.(null);
    } catch {
      setLocalError("That could not be used.");
    } finally {
      setBusy(false);
      setPending("");
    }
  }

  async function submit(text = draft, options?: { fromHint?: boolean }) {
    if (slotStep) {
      if (sectionEdit?.mode === "remove") {
        await removeSection();
        return;
      }
      if (imageEdit) {
        cancelSectionEdit();
        return;
      }
      if (sectionEdit) {
        await saveSection();
        return;
      }
      if (busy) return;
      setBusy(true);
      setPending(pricingStep ? "Done" : sectionCommitted ? "Submit" : "Skip");
      setLocalError("");
      const ok = await goToStep(pricingStep ? "complete" : nextStep("sections", patternId, stepFlags));
      setBusy(false);
      setPending("");
      if (ok) onSectionEdit?.(null);
      return;
    }

    if (headerStep) {
      if (busy) return;
      setBusy(true);
      setPending(unchangedHeader ? "Skip" : "Submit");
      setLocalError("");
      await goToStep(nextStep("header", patternId, stepFlags));
      setBusy(false);
      setPending("");
      return;
    }

    if (imageStep && !text.trim()) {
      if (busy) return;
      setBusy(true);
      setPending(imageryDirty ? "Submit" : "Skip");
      setLocalError("");
      await goToStep(nextStep("imagery", patternId, stepFlags));
      setBusy(false);
      setPending("");
      return;
    }

    const message = text.trim();
    const skipping = (canSkip && !message) || (unchangedPrefill && message === baseline.trim());
    if ((!message && !skipping) || busy) return;
    setBusy(true);
    setPending(skipping ? "Skip" : message);
    setLocalError("");
    const started = Date.now();
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: skipping ? "Skip" : message,
          advance: true,
          fromHint: options?.fromHint === true,
          skip: skipping,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        project?: PublicProject;
      };
      const wait = Math.max(0, 500 - (Date.now() - started));
      if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (!response.ok || !data.project) {
        setLocalError(data.error || "That could not be used.");
        return;
      }
      setDraft("");
      onProject(data.project);
      setExamples(data.project.examples ?? []);
    } catch {
      setLocalError("That could not be used.");
    } finally {
      setBusy(false);
      setPending("");
    }
  }

  async function selectExample(item: ExampleItem) {
    if (busy) return;
    if (!imageStep && !headerStep) setDraft(item.title);
    setLocalError("");
    if (!imageStep && !headerStep) {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
    const response = await fetch("/api/examples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    });
    const data = await response.json();
    if (!response.ok) {
      setLocalError(data.error || "Could not apply that example.");
      return;
    }
    onProject(data.project);
    if (data.project.examples?.length) setExamples(data.project.examples);
  }

  async function browseExamples(query: string) {
    if (busy) return;
    setBusy(true);
    setLocalError("");
    const response = await fetch("/api/examples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setLocalError(data.error || "Could not load examples.");
      return;
    }
    onProject(data.project);
    setExamples((data.project.examples ?? []).filter((item: ExampleItem) => item.kind === "background"));
  }

  async function cancelDroppedPhoto() {
    if (!imageryPhotoDirty || !currentBackgroundId || busy) return;
    setBusy(true);
    setLocalError("");
    try {
      const response = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: currentBackgroundId,
          pageId: composePage,
          restoreAssetId: imageryBaselines[composePage] || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.project) {
        setLocalError(data.error || "That photo could not be removed.");
        return;
      }
      onProject(data.project);
      setExamples(data.project.examples ?? []);
    } catch {
      setLocalError("That photo could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  function handleUploadError(result: { reason: string; needsAuth?: boolean; needsMembership?: boolean }) {
    setLocalError(result.reason);
    if (result.needsAuth) onNeedAuth?.();
    if (result.needsMembership) onNeedMembership?.();
  }

  async function onDropFile(file: File) {
    setBusy(true);
    const extras =
      imageEdit && isShopPage(sectionEdit?.pageId)
        ? { category: sectionEdit.pageId, itemId: sectionEdit.itemId || sectionEdit.sectionId }
        : imageStep
          ? { role: "background" as const, pageId: composePage }
          : undefined;
    const result = await uploadStudioImage(file, extras);
    setBusy(false);
    if (!result.ok) {
      handleUploadError(result);
      return;
    }
    const data = result.data as { project?: PublicProject };
    if (data.project) onProject(data.project);
  }

  async function goBack() {
    if (!prior || busy) return;
    setBusy(true);
    setLocalError("");
    const wizard =
      prior === "mood" ? "mood" : prior === "font" ? "font" : prior === "purpose" ? "type" : null;
    const response = wizard
      ? await fetch("/api/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reopen", stage: wizard }),
        })
      : await fetch("/api/step", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step: prior }),
        });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setLocalError(data.error || "Could not go back.");
      return;
    }
    onProject(data.project);
    onSectionEdit?.(null);
  }

  if (project.step === "access") {
    return (
      <AccessPanel
        project={project}
        onProject={onProject}
        signedIn={signedIn}
        onAuth={onAuth}
        showYourPages={showYourPages}
        openingPages={openingPages}
        onYourPages={onYourPages}
      />
    );
  }

  if (project.step === "checkout") {
    return (
      <CheckoutPanel
        project={project}
        onProject={onProject}
        signedIn={signedIn}
        onAuth={onAuth}
        showYourPages={showYourPages}
        openingPages={openingPages}
        onYourPages={onYourPages}
      />
    );
  }

  const visibleHints = imageEdit || captionEdit || headingEdit || priceEdit || navEdit || pricingStep ? [] : sectionsStep ? sectionHints : project.suggestions;
  const visibleExamples = headerStep
    ? examples.filter((item) => item.kind === "header")
    : imageStep
      ? examples.filter((item) => item.kind === "background")
      : [];

  return (
    <section className="order-2 flex min-h-0 min-w-0 flex-1 flex-col border-ink/10 bg-paper sm:order-1 sm:w-[42%] sm:max-w-[460px] sm:min-w-[280px] sm:flex-none sm:shrink-0 sm:border-r">
      <div ref={threadRef} className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-4">
        <div className="space-y-5">
          <YourPagesButton
            visible={showYourPages}
            busy={openingPages}
            onClick={() => onYourPages?.()}
          />
          <article className="mr-6">
            <p className="mb-1 text-[10px] uppercase tracking-[0.16em] text-muted">PageBuilder</p>
            <p className="serif text-xl leading-7">{promptText}</p>
            {project.pattern ? (
              <p className="mt-3 text-xs leading-5 text-muted">
                Library: {project.pattern.name}
                {project.mood ? ` · ${project.mood.name}` : ""}
                {project.font ? ` · ${project.font.name}` : ""}
              </p>
            ) : null}
            {project.step === "name" ? (
              <p className="mt-3 text-sm leading-6 text-ink-soft">
                The name stays required. You can also attach a logo — JPEG, PNG, or WebP, under 2 MB and no larger than
                1600×800. The logo replaces the name; if it fails to load, the name is the fallback.
              </p>
            ) : null}
            {pricingStep ? (
              <label className="mt-4 flex items-center justify-between gap-3 text-sm">
                <span>Show prices and checkout on this page</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void (async () => {
                      setBusy(true);
                      const response = await fetch("/api/checkout-feature", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          feature: project.checkoutFeature === "hosted" ? "none" : "hosted",
                          payoutEmail: project.payoutEmail,
                          advance: false,
                        }),
                      });
                      const data = await response.json();
                      setBusy(false);
                      if (data.project) onProject(data.project);
                    })();
                  }}
                  className={`px-3 py-1 text-xs ${
                    project.checkoutFeature === "hosted" ? "bg-ink text-[var(--paper)]" : "border border-ink/20"
                  }`}
                >
                  {project.checkoutFeature === "hosted" ? "On" : "Off"}
                </button>
              </label>
            ) : null}
          </article>
          {busy && pending ? (
            <div className="flex items-center gap-3">
              <span className="pb-spinner" aria-hidden />
              <p className="text-sm text-muted">Matching that to the template library…</p>
            </div>
          ) : null}
        </div>
        {busy && pending ? null : (
          <ExampleDrawer
            examples={visibleExamples}
            selectedId={
              project.selectedExampleId ||
              visibleExamples.find((item) => draft.trim() === item.title || draft.toLowerCase().includes(item.id))?.id
            }
            onSelect={(item) => void selectExample(item)}
          />
        )}
      </div>

      <div className="border-t border-ink/10 px-4 py-4">
        <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-muted">{current.title}</p>
        {showInput ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {visibleHints.map((hint, index) => {
              const example = visibleExamples.find((item) => hint === `Use ${item.id}` || hint === item.title);
              const selected =
                pending === hint ||
                draft.trim() === hint ||
                (example != null && (draft.trim() === example.title || project.selectedExampleId === example.id));
              return (
                <button
                  key={`hint-${hint}-${index}`}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (example) void selectExample(example);
                    else if (/\b(browse|backgrounds?)\b/i.test(hint)) void browseExamples(hint);
                    else if (sectionsStep) {
                      setDraft(hint);
                      window.requestAnimationFrame(() => inputRef.current?.focus());
                    } else void submit(hint, { fromHint: true });
                  }}
                  className={`px-2 py-1 text-xs ${
                    selected
                      ? "bg-ink text-[var(--paper)]"
                      : "border border-ink/15 text-ink-soft hover:border-ink/40"
                  }`}
                >
                  {example?.title ?? hint}
                </button>
              );
            })}
          </div>
        ) : headerStep ? (
          <p className="mb-3 text-xs text-muted">
            Selected: {visibleExamples.find((item) => item.id === project.selectedExampleId)?.title ?? "Editorial stack"}
          </p>
        ) : null}
        {(error || localError) && <p className="mb-2 text-xs text-clay">{error || localError}</p>}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          onDragOver={(event) => {
            if (!imageStep && !imageEdit) return;
            event.preventDefault();
            setDropOver(true);
          }}
          onDragLeave={() => {
            if (!imageStep && !imageEdit) return;
            setDropOver(false);
          }}
          onDrop={(event) => {
            if (!imageStep && !imageEdit) return;
            event.preventDefault();
            setDropOver(false);
            const file = event.dataTransfer.files[0];
            if (file) void onDropFile(file);
          }}
          className={`bg-paper ${showInput || removing || imageEdit ? "border px-3 pt-3 pb-2" : "pb-1"} ${
            (imageStep || imageEdit) && dropOver ? "border-clay" : showInput || removing || imageEdit ? "border-ink/20" : ""
          }`}
        >
          {removing ? (
            <p className="min-h-[72px] text-sm leading-6">
              {resettingNav
                ? `Reset the menu to ${defaultMenuNames}? Custom page names will be replaced.`
                : removingNav
                  ? `Remove “${removeTitle}” from the menu?`
                  : removingCaption
                    ? "Remove the text under this photo?"
                    : removingSizes
                      ? "Remove the size selector from this look?"
                      : `Remove ${removeTitle ? `“${removeTitle}”` : "this section"} from the page?`}
            </p>
          ) : null}
          {imageEdit ? (
            <p className="min-h-[72px] text-sm leading-6 text-ink-soft">
              Drop a JPEG, PNG, or WebP onto this prompt to fill the selected slot.
              {signedIn && !project.entitlements.membership
                ? ` Free accounts can add ${LIMITS.freeImageLimit} photos.`
                : !signedIn
                  ? " Create an account to add photos."
                  : ""}
            </p>
          ) : null}
          {showInput && !imageEdit ? (
            <>
              {sectionsStep && sectionEdit && sectionEdit.kind !== "footer" && !captionEdit && !headingEdit && !priceEdit && !navEdit ? (
                <input
                  ref={titleRef}
                  value={draftTitle}
                  disabled={busy}
                  onChange={(event) => setDraftTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      inputRef.current?.focus();
                    }
                  }}
                  maxLength={48}
                  placeholder="Section header"
                  className="mb-2 w-full bg-transparent text-sm font-medium leading-6 outline-none disabled:opacity-50"
                />
              ) : null}
              <textarea
                ref={inputRef}
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submit();
                  }
                }}
                rows={navTabEdit || headingEdit ? 2 : 3}
                maxLength={navTabEdit ? NAV_TAB_MAX : headingEdit ? 32 : 2000}
                placeholder={
                  imageStep
                    ? "Drop image here"
                    : priceEdit
                      ? "Price, for example 180"
                      : headingEdit
                        ? "Header above this photo"
                      : navTabEdit
                        ? "Page name"
                      : captionEdit
                        ? "Text under this photo"
                    : sectionsStep && sectionEdit?.kind !== "footer"
                      ? "Text below the header"
                      : "Pick a card above, or type your answer…"
                }
                className="min-h-[72px] w-full resize-none bg-transparent text-sm leading-6 outline-none disabled:opacity-50"
              />
            </>
          ) : null}
          <div className={`${showInput || removing || imageEdit ? "mt-2" : ""} flex items-center justify-between gap-2`}>
            {imageStep || imageEdit || project.step === "name" ? (
              <ImageAttachButton
                disabled={busy}
                extras={
                  project.step === "name"
                    ? { role: "logo" }
                    : imageEdit && isShopPage(sectionEdit?.pageId)
                    ? { category: sectionEdit.pageId, itemId: sectionEdit.itemId || sectionEdit.sectionId }
                    : imageStep
                      ? { role: "background", pageId: composePage }
                      : undefined
                }
                onError={handleUploadError}
                onUploaded={(payload) => {
                  const data = payload as { project?: PublicProject };
                  if (data.project) onProject(data.project);
                }}
              />
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {sectionEdit ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancelSectionEdit}
                  className="border border-ink/20 px-4 py-2 text-sm disabled:opacity-40"
                >
                  Cancel
                </button>
              ) : prior ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void goBack()}
                  className="border border-ink/20 px-4 py-2 text-sm disabled:opacity-40"
                >
                  Back
                </button>
              ) : null}
              {imageryPhotoDirty ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void cancelDroppedPhoto()}
                  className="border border-ink/20 px-4 py-2 text-sm disabled:opacity-40"
                >
                  Cancel
                </button>
              ) : null}
              {addingSizes || addingNav ? null : (
              <button
                type="submit"
                disabled={submitDisabled}
                className="inline-flex items-center gap-2 bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
              >
                {busy && pending ? (
                  <>
                    <span className="pb-spinner !h-3.5 !w-3.5 !border-[1.5px] !border-[var(--paper)]/30 !border-t-[var(--paper)]" />
                    {pending === "Skip"
                      ? "Skipping…"
                      : pending === "Remove"
                        ? "Removing…"
                        : pending === "Add" || pending === "Update"
                          ? "Saving…"
                          : "Matching…"}
                  </>
                ) : (
                  submitLabel
                )}
              </button>
              )}
            </div>
          </div>
        </form>
        {imageStep ? (
          <p className="mt-2 text-[11px] text-muted">
            {imageryPhotoDirty
              ? "That photo is the page background. Cancel or Remove Background clears it. Submit keeps it."
              : imageryExampleDirty
                ? "That color card is selected. Submit keeps it."
                : "Click the page preview to add a background photo for this menu page. Open the menu to set a different page."}
          </p>
        ) : sectionsStep ? (
          <p className="mt-2 text-[11px] text-muted">
            {sectionEdit
              ? sectionEdit.mode === "remove"
                ? resettingNav
                  ? "Cancel keeps the current menu. Reset restores the original page names."
                  : removingNav
                    ? "Cancel keeps the page in the menu. Remove takes it off."
                    : removingCaption
                      ? "Cancel keeps the text under this photo."
                      : removingSizes
                        ? "Cancel keeps the size selector on this look."
                        : "Cancel keeps the section. Remove takes it off the page."
                : sectionEdit.kind === "image"
                  ? signedIn
                    ? project.entitlements.membership
                      ? "That photo fills the selected slot. A category can hold 32 looks."
                      : `Free accounts can add ${LIMITS.freeImageLimit} photos. Membership unlocks more.`
                    : "Create an account to add photos to this page."
                  : sectionEdit.kind === "footer"
                    ? "Change the closing line, then update."
                    : "Change the header and the text beneath it, then update."
              : shopCompose
                ? "Click a slot in the preview to add a photo. Skip when this category has what it needs."
                : "Click a section in the preview to change it, or skip if this page already has what it needs."}
          </p>
        ) : headerStep ? (
          <p className="mt-2 text-[11px] text-muted">Pick a header style, then submit to add photos.</p>
        ) : refineStep ? (
          <p className="mt-2 text-[11px] text-muted">
            Write a change and submit to update the preview. Skip when the page feels right.
          </p>
        ) : (
          <p className="mt-2 text-[11px] text-muted">
            Answer this question, then submit. The next topic appears after PageBuilder matches your answer.
          </p>
        )}
      </div>
    </section>
  );
}
