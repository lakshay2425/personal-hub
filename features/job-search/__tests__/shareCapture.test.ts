import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseSharedContent } from "../lib/shareCapture";

describe("Job Search share capture parsing", () => {
  it("prefills a LinkedIn company name and keeps its page link in notes", () => {
    const result = parseSharedContent({
      title: "Acme Labs | LinkedIn",
      text: "",
      url: "https://www.linkedin.com/company/acme-labs-123/",
    });

    assert.equal(result.companyName, "Acme Labs");
    assert.equal(result.companyWebsite, "");
    assert.equal(
      result.companyNotes,
      "LinkedIn company page: https://www.linkedin.com/company/acme-labs-123/",
    );
  });

  it("prefills a company website URL and derives a fallback name from its domain", () => {
    const result = parseSharedContent({
      title: "",
      text: "",
      url: "https://www.acme.example/careers",
    });

    assert.equal(result.companyName, "Acme");
    assert.equal(result.companyWebsite, "https://www.acme.example/careers");
    assert.equal(result.companyNotes, "");
  });

  it("extracts a LinkedIn lead name from the profile slug", () => {
    const result = parseSharedContent({
      title: "LinkedIn",
      text: "",
      url: "https://www.linkedin.com/in/jane-doe-123456/",
    });

    assert.equal(result.leadName, "Jane Doe");
    assert.equal(
      result.linkedinUrl,
      "https://www.linkedin.com/in/jane-doe-123456/",
    );
    assert.equal(result.suggestedChannel, "LinkedIn");
  });

  it("uses an X display title when available and stores the profile URL", () => {
    const result = parseSharedContent({
      title: "Jane Doe (@jane) / X",
      text: "",
      url: "https://x.com/jane/status/123",
    });

    assert.equal(result.leadName, "Jane Doe");
    assert.equal(result.xProfileUrl, "https://x.com/jane");
    assert.equal(result.suggestedChannel, "X");
  });

  it("extracts a URL from shared text and rejects non-web schemes", () => {
    const result = parseSharedContent({
      title: "Acme",
      text: "Take a look: https://acme.example/about.",
      url: "javascript:alert(1)",
    });

    assert.equal(result.sharedUrl, "https://acme.example/about");
    assert.equal(result.companyWebsite, "https://acme.example/about");
  });
});
