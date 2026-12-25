export interface SharedContent {
  title: string;
  text: string;
  url: string;
}

export interface ShareCapturePrefill {
  sharedUrl: string;
  companyName: string;
  leadName: string;
  companyWebsite: string;
  companyLinkedin: string;
  linkedinUrl: string;
  xProfileUrl: string;
  suggestedChannel: "LinkedIn" | "X";
}

function parseWebUrl(value: string): URL | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    // Shared URLs often include app tracking parameters such as platform and
    // mobile type. Those do not belong in the saved website or profile URL.
    url.search = "";
    return url;
  } catch {
    return null;
  }
}

function extractUrlFromText(text: string): string {
  const match = text.match(/https?:\/\/[^\s<>"'`]+/i)?.[0];
  return match?.replace(/[.,!?;:)\]}]+$/, "") ?? "";
}

function isHost(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function titleName(title: string): string {
  const cleaned = title
    .trim()
    .replace(/\s*(?:\||·|—|–|-)\s*(?:LinkedIn|X|Twitter)\s*$/i, "")
    .replace(/\s*\/\s*X\s*$/i, "")
    .trim();

  if (!cleaned || /^(LinkedIn|X|Twitter|Profile)$/i.test(cleaned)) return "";

  const xTitleMatch = cleaned.match(/^(.+?)\s+\(@[^)]+\)$/);
  return (xTitleMatch?.[1] ?? cleaned).trim();
}

function nameFromSlug(value: string): string {
  const words = decodeSegment(value)
    .replace(/-\d+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ");
  return words
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(" ");
}

function getLinkedInProfileSlug(url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[0]?.toLowerCase() !== "in" && segments[0]?.toLowerCase() !== "pub") {
    return "";
  }
  return segments[1] ?? "";
}

function getLinkedInCompanySlug(url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);
  return segments[0]?.toLowerCase() === "company" ? segments[1] ?? "" : "";
}

function getXHandle(url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);
  const handle = segments[0] ?? "";
  if (!handle || ["home", "explore", "search", "i", "intent", "share"].includes(handle.toLowerCase())) {
    return "";
  }
  return handle;
}

function getSuggestedCompanyName(title: string, url: URL | null): string {
  const fromTitle = titleName(title);
  if (fromTitle) return fromTitle;

  if (!url) return "";
  const linkedinSlug = getLinkedInCompanySlug(url);
  if (linkedinSlug) return nameFromSlug(linkedinSlug);

  return nameFromSlug(url.hostname.replace(/^www\./i, "").split(".")[0] ?? "");
}

export function parseSharedContent(content: SharedContent): ShareCapturePrefill {
  const sharedUrl =
    parseWebUrl(content.url)?.href ??
    parseWebUrl(extractUrlFromText(content.text))?.href ??
    "";
  const url = sharedUrl ? new URL(sharedUrl) : null;
  const title = titleName(content.title);
  const isLinkedIn = url ? isHost(url.hostname, "linkedin.com") : false;
  const isX = url
    ? isHost(url.hostname, "x.com") || isHost(url.hostname, "twitter.com")
    : false;
  const linkedinProfileSlug =
    url && isLinkedIn ? getLinkedInProfileSlug(url) : "";
  const linkedinCompanySlug =
    url && isLinkedIn ? getLinkedInCompanySlug(url) : "";
  const xHandle = url && isX ? getXHandle(url) : "";
  const linkedinUrl = linkedinProfileSlug ? sharedUrl : "";
  const xProfileUrl = xHandle ? `https://x.com/${encodeURIComponent(xHandle)}` : "";
  const companyLinkedin = linkedinCompanySlug ? sharedUrl : "";
  const companyWebsite = sharedUrl && !isLinkedIn ? sharedUrl : "";

  return {
    sharedUrl,
    companyName: getSuggestedCompanyName(content.title, url),
    leadName:
      title ||
      nameFromSlug(linkedinProfileSlug) ||
      nameFromSlug(xHandle),
    companyWebsite,
    companyLinkedin,
    linkedinUrl,
    xProfileUrl,
    suggestedChannel: isX ? "X" : "LinkedIn",
  };
}
