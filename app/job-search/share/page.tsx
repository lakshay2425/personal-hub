import { Suspense } from "react";

import { ShareTargetCapture } from "@/features/job-search/components/ShareTargetCapture";

export default function JobSearchSharePage() {
  return (
    <main className="min-h-full p-4 sm:p-6 lg:p-8">
      <Suspense
        fallback={
          <p className="mx-auto max-w-xl rounded-xl border border-zinc-200 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            Preparing shared link…
          </p>
        }
      >
        <ShareTargetCapture />
      </Suspense>
    </main>
  );
}
