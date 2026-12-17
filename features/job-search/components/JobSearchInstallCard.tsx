"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export function JobSearchInstallCard() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;

    setIsPrompting(true);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
    } catch {
      toast.error("Could not open the install prompt. Try Chrome's menu instead.");
    } finally {
      setIsPrompting(false);
    }
  };

  return (
    <section className="max-w-xl rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="p-4 sm:p-6">
        <h2 className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
          Job Search home screen icon
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Add one optional icon that opens directly to Job Search. Your Personal
          Hub icon will continue to open the whole app. On supported Android
          browsers, the installed app can also receive links from the share
          sheet.
        </p>
        {isInstalled ? (
          <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Job Search was added to your home screen.
          </p>
        ) : installPrompt ? (
          <button
            type="button"
            onClick={handleInstall}
            disabled={isPrompting}
            className="mt-4 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {isPrompting ? "Opening install prompt..." : "Add Job Search icon"}
          </button>
        ) : (
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
            To add it on Android, open this page in Chrome, tap the menu, then
            choose <span className="font-medium">Install app</span> or{" "}
            <span className="font-medium">Add to Home screen</span>.
          </p>
        )}
      </div>
    </section>
  );
}
