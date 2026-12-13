import type { Metadata } from "next";

import { createSectionMetadata } from "@/lib/og/metadata";

import { JobSearchShell } from "@/features/job-search/components/JobSearchShell";

export const metadata: Metadata = {
  ...createSectionMetadata("jobSearch", "/job-search"),
  manifest: "/job-search.webmanifest",
};

export default function JobSearchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <JobSearchShell>{children}</JobSearchShell>;
}
