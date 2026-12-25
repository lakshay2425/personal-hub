"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

const STORAGE_KEY = "jobOutreachOnboarding:v1:completed";
const steps = [
  { href: "/job-search", page: "Dashboard", title: "Your outreach in one place", text: "Track conversations across email, LinkedIn and X in one place, so you can see who you contacted and what happened next." },
  { href: "/job-search/companies", page: "Companies", title: "Add a company", text: "Start by adding a company you want to reach. You can then organize your contacts under that company." },
  { href: "/job-search/leads", page: "Leads", title: "Add a lead and touchpoints", text: "Add a lead to the company, then record touchpoints such as connection requests, messages and replies to keep their history together." },
  { href: "/job-search", page: "Dashboard", title: "Plan from the dashboard", text: "Use the dashboard calendar to see planned new outreach and follow-ups, and decide who to contact next." },
  { href: "/job-search/actions", page: "Actions", title: "Remember your actions", text: "Track promises and tasks in Actions—for example, a blog post you promised to share—so you don't have to keep everything in your head." },
];

export function JobSearchOnboarding() {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startNavigation] = useTransition();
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

  // Navigate only in response to a tour control. Users are free to explore
  // other pages without the tour redirecting them back.
  const goToStep = (index: number) => {
    setStep(index);
    const href = steps[index].href;
    if (pathname !== href) {
      startNavigation(() => router.replace(href));
    }
  };

  const finish = () => {
    try { localStorage.setItem(STORAGE_KEY, "true"); } catch { /* Storage may be unavailable. */ }
    setDismissed(true);
    setOpen(false);
  };

  if (!isOpen) {
    return (
      <div className="mb-3 flex justify-end">
        <button type="button" onClick={() => { setOpen(true); goToStep(0); }} className="text-sm text-zinc-600 underline dark:text-zinc-400">Replay introduction</button>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="job-outreach-tour-title"
      onKeyDown={(event) => { if (event.key === "Escape") finish(); }}
      className="mb-5 rounded-xl border border-zinc-300 bg-zinc-50 p-3 sm:p-4 dark:border-zinc-700 dark:bg-zinc-900/60"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Quick tour · Step {step + 1} of {steps.length}</p>
        <button type="button" onClick={finish} className="rounded px-2 py-1 text-xs text-zinc-600 underline dark:text-zinc-400">Skip onboarding</button>
      </div>
      <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 id="job-outreach-tour-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{currentStep.title}</h2>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            {isNavigating && !isOnStepPage ? "Opening the feature page…" : currentStep.text}
          </p>
          {!isOnStepPage && !isNavigating && (
            <button type="button" onClick={() => goToStep(step)} className="mt-1 text-sm font-medium text-zinc-700 underline dark:text-zinc-200">Go to {currentStep.page}</button>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {step > 0 && <button type="button" disabled={isNavigating} onClick={() => goToStep(step - 1)} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-zinc-600">Back</button>}
          <button type="button" disabled={isNavigating} onClick={() => step === steps.length - 1 ? finish() : goToStep(step + 1)} className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{step === steps.length - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>
    </section>
  );
}
