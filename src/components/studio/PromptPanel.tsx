"use client";

import { useEffect, useRef, useState } from "react";
import { ExampleDrawer } from "./ExampleDrawer";
import { ImageAttachButton, uploadStudioImage } from "./ImageDropzone";
import { AccessPanel } from "./AccessPanel";
import { YourPagesButton } from "./YourPagesButton";
import { suggestionsForEdit, type SectionEdit } from "@/lib/compose-pages";
import { LIMITS } from "@/lib/config";
import { nextStep, previousStep, STEP_COPY } from "@/lib/guide";
import { isShopCategory } from "@/lib/shop";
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
  const [imageryBaseline, setImageryBaseline] = useState(project.backgroundAssetId ?? "");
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
  const shopCompose = project.compose.navKind === "burger";
  const imageEdit = sectionsStep && sectionEdit?.kind === "image";
  const headerVisit = headerStep ? `${project.id}:header` : "";
  if (headerStep && headerVisitRef.current !== headerVisit) {
    setHeaderBaseline(project.headerStyle);
  }
  headerVisitRef.current = headerVisit;
  const imageryVisit = imageStep ? `${project.id}:imagery` : "";
  if (imageStep && imageryVisitRef.current !== imageryVisit) {
    setImageryBaseline(project.backgroundAssetId ?? "");
    setImageryExampleBaseline(project.selectedExampleId ?? "");
  }
  imageryVisitRef.current = imageryVisit;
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
  const imageryPhotoDirty = imageStep && (project.backgroundAssetId ?? "") !== imageryBaseline;
  const imageryExampleDirty = imageStep && (project.selectedExampleId ?? "") !== imageryExampleBaseline;
  const imageryDirty = imageryPhotoDirty || imageryExampleDirty;
  const refineStep = project.step === "refine";
  const canSkip =
    refineStep ||
    (imageStep && !imageryDirty) ||
    (sectionsStep && !sectionEdit) ||
    unchangedPrefill ||
    unchangedHeader;
  const hasDraft = Boolean(draft.trim());
  const hasSectionDraft =
    sectionEdit?.kind === "footer" ? hasDraft : Boolean(draft.trim() || draftTitle.trim());
  const patternId = project.pattern?.id;
  const prior = previousStep(project.step, patternId);
  const removing = sectionsStep && sectionEdit?.mode === "remove";
  const sectionHints = sectionsStep ? suggestionsForEdit(sectionEdit) : [];
  const showInput = !headerStep && (!sectionsStep || (!!sectionEdit && !removing));
  const removeTitle =
    removing && sectionEdit?.sectionId
      ? project.compose.pages.find((page) => page.id === sectionEdit.pageId)?.sections.find(
          (section) => section.id === sectionEdit.sectionId,
        )?.title
      : undefined;
  const submitLabel = sectionsStep
    ? removing
      ? "Remove"
      : imageEdit
        ? "Done"
        : sectionEdit?.mode === "add"
          ? "Add"
          : sectionEdit
            ? "Update"
            : sectionCommitted
              ? "Submit"
              : "Skip"
    : canSkip && (!hasDraft || unchangedPrefill || unchangedHeader)
      ? "Skip"
      : "Submit";
  const submitDisabled =
    busy ||
    (sectionsStep && !!sectionEdit && !removing && !imageEdit && !hasSectionDraft) ||
    (!sectionsStep && !headerStep && !imageStep && !hasDraft && !canSkip);
  const promptText =
    shopCompose && sectionsStep && !sectionEdit
      ? "What belongs on this page? Click a slot in the preview to add a photo of a look."
      : shopCompose && imageEdit
        ? "Drop a photo into this slot. Looks are sized three or four across on larger screens."
        : current.prompt;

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
    if (!sectionsStep) return;
    if (!sectionEdit) {
      setDraft("");
      setDraftTitle("");
      return;
    }
    if (sectionEdit.mode === "remove") {
      setDraft("");
      setDraftTitle("");
      return;
    }
    if (sectionEdit.kind === "image") {
      setDraftTitle("");
      setDraft("");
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
  }, [sectionsStep, sectionEdit?.pageId, sectionEdit?.mode, sectionEdit?.kind, sectionEdit?.sectionId, sectionEdit?.afterId]);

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
    if (!sectionEdit || sectionEdit.mode !== "remove" || !sectionEdit.sectionId) return;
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
    if (!sectionEdit || imageEdit || !hasSectionDraft) return;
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
          title: draftTitle,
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
    if (sectionsStep) {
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
      setPending(sectionCommitted ? "Submit" : "Skip");
      setLocalError("");
      const ok = await goToStep(nextStep("sections", patternId));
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
      await goToStep(nextStep("header", patternId));
      setBusy(false);
      setPending("");
      return;
    }

    if (imageStep && !text.trim()) {
      if (busy) return;
      setBusy(true);
      setPending(imageryDirty ? "Submit" : "Skip");
      setLocalError("");
      await goToStep(nextStep("imagery", patternId));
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
    if (!imageryPhotoDirty || !project.backgroundAssetId || busy) return;
    setBusy(true);
    setLocalError("");
    try {
      const response = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: project.backgroundAssetId,
          restoreAssetId: imageryBaseline || undefined,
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
      imageEdit && isShopCategory(sectionEdit?.pageId)
        ? { category: sectionEdit.pageId, itemId: sectionEdit.itemId || sectionEdit.sectionId }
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

  const visibleHints = imageEdit ? [] : sectionsStep ? sectionHints : project.suggestions;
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
            {visibleHints.map((hint) => {
              const example = visibleExamples.find((item) => hint === `Use ${item.id}` || hint === item.title);
              const selected =
                pending === hint ||
                draft.trim() === hint ||
                (example != null && (draft.trim() === example.title || project.selectedExampleId === example.id));
              return (
                <button
                  key={hint}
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
              Remove {removeTitle ? `“${removeTitle}”` : "this section"} from the page?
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
              {sectionsStep && sectionEdit && sectionEdit.kind !== "footer" ? (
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
                rows={3}
                maxLength={2000}
                placeholder={
                  imageStep
                    ? "Drop image here"
                    : sectionsStep && sectionEdit?.kind !== "footer"
                      ? "Text below the header"
                      : "Pick a card above, or type your answer…"
                }
                className="min-h-[72px] w-full resize-none bg-transparent text-sm leading-6 outline-none disabled:opacity-50"
              />
            </>
          ) : null}
          <div className={`${showInput || removing || imageEdit ? "mt-2" : ""} flex items-center justify-between gap-2`}>
            {imageStep || imageEdit ? (
              <ImageAttachButton
                disabled={busy}
                extras={
                  imageEdit && isShopCategory(sectionEdit?.pageId)
                    ? { category: sectionEdit.pageId, itemId: sectionEdit.itemId || sectionEdit.sectionId }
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
            </div>
          </div>
        </form>
        {imageStep ? (
          <p className="mt-2 text-[11px] text-muted">
            {imageryPhotoDirty
              ? "That photo is the page background. Cancel removes it. Submit keeps it."
              : imageryExampleDirty
                ? "That background is selected. Submit keeps it."
                : "Drop a JPEG, PNG, or WebP onto the prompt. 640×400 min. Large photos are resized to fit."}
          </p>
        ) : sectionsStep ? (
          <p className="mt-2 text-[11px] text-muted">
            {sectionEdit
              ? sectionEdit.mode === "remove"
                ? "Cancel keeps the section. Remove takes it off the page."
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
