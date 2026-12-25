"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";

const STORAGE_KEY = "jobOutreachOnboarding:v1:completed";
const steps = [
  { href: "/job-search", title: "Your outreach in one place", text: "Track conversations across email, LinkedIn and X in one place, so you can see who you contacted and what happened next." },
  { href: "/job-search/companies", title: "Add a company", text: "Start by adding a company you want to reach. You can then organize your contacts under that company." },
  { href: "/job-search/leads", title: "Add a lead and touchpoints", text: "Add a lead to the company, then record touchpoints such as connection requests, messages and replies to keep their history together." },
  { href: "/job-search", title: "Plan from the dashboard", text: "Use the dashboard calendar to see planned new outreach and follow-ups, and decide who to contact next." },
  { href: "/job-search/actions", title: "Remember your actions", text: "Track promises and tasks in Actions—for example, a blog post you promised to share—so you don't have to keep everything in your head." },
];

export function JobSearchOnboarding() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [dismissed, setDismissed] = useState(false);
  let needsOnboarding = false;
  if (isClient) {
    try { needsOnboarding = localStorage.getItem(STORAGE_KEY) !== "true"; }
    catch { needsOnboarding = true; }
  }
  const isOpen = open || (isClient && needsOnboarding && !dismissed);
  const currentStep = steps[step];
  const isOnStepPage = pathname === currentStep.href;

  // The job-search layout stays mounted during navigation, so the tour retains
  // its step as the real feature pages change underneath it.
  useEffect(() => {
    if (isOpen && !isOnStepPage) router.replace(currentStep.href);
  }, [isOpen, isOnStepPage, currentStep.href, router]);

  const finish = useCallback(() => {
    try { localStorage.setItem(STORAGE_KEY, "true"); } catch { /* Storage may be unavailable. */ }
    setDismissed(true);
    setOpen(false);
  }, []);
  return (
    <>
      <button type="button" onClick={() => { setStep(0); setOpen(true); }} className="text-sm text-zinc-600 underline dark:text-zinc-400">Replay introduction</button>
      {/* The sticky header has backdrop-filter, which otherwise makes its
          descendants' fixed positioning relative to the header, not the viewport. */}
      {isClient && createPortal(
        <Modal isOpen={isOpen} onClose={finish} title={currentStep.title} size="md">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Step {step + 1} of {steps.length}</p>
          <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300" aria-live="polite">
            {isOnStepPage ? currentStep.text : "Opening the feature page…"}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={finish} className="mr-auto px-2 py-2 text-sm text-zinc-600 underline dark:text-zinc-400">Skip onboarding</button>
            {step > 0 && <button type="button" disabled={!isOnStepPage} onClick={() => setStep(step - 1)} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-600">Back</button>}
            <button type="button" disabled={!isOnStepPage} onClick={() => step === steps.length - 1 ? finish() : setStep(step + 1)} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{step === steps.length - 1 ? "Finish" : "Next"}</button>
          </div>
        </Modal>,
        document.body,
      )}
    </>
  );
}
