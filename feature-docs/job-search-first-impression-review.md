# Job Search Tracker: First-Impression Review

## Purpose of this review

This is a product review from the perspective of someone encountering the Job
Search Tracker for the first time while trying to find a job and do outreach.
It is based on the implemented feature set and project documentation, not on a
moderated usability study or feedback from new users. The rating is therefore
a reasoned first impression, not a measured usability score.

## Overall rating

**7.5/10**

The Job Search Tracker is a capable personal outreach CRM with thoughtful
separation between people, communication history, commitments, follow-ups,
and applications. Its main opportunity is helping a new user understand where
to begin and how those pieces fit together.

| Area | Rating | First impression |
|---|---:|---|
| Purpose and workflow coverage | 8/10 | Covers the core cycle of organizing contacts, recording outreach, following up, and tracking applications. |
| Relationship context | 8/10 | Company and lead records keep people connected to the organizations they belong to. |
| Follow-through | 8/10 | Touchpoints, a follow-up queue, snoozing, scheduling, and per-lead actions support deliberate outreach. |
| First-use clarity | 6.5/10 | The concepts are useful but a first-time user may need help distinguishing leads, touchpoints, actions, and follow-ups. |
| Data ownership and portability | 7/10 | Local-first storage is privacy-friendly, and JSON backups provide portability, but users need to understand device/browser-local storage and back up their data. |

## What works well

- **It treats networking as more than sending messages.** Company and lead
  records provide context; touchpoints preserve what happened; talking points
  support preparation; and actions track commitments separately from
  conversations.
- **Networking and applications are both represented without conflating them.**
  Users can track relationships and job applications in the same workspace
  while keeping their progress distinct.
- **Follow-through is a first-class part of the workflow.** Scheduling,
  snoozing, and the outreach queue help users return to conversations instead
  of relying entirely on memory.
- **Reusable material has a clear place.** Templates and achievements can
  support outreach and applications without sending messages automatically.
- **Local-first storage is a meaningful product choice.** Records remain in
  browser IndexedDB rather than being stored in a centralized user database;
  JSON backup/import offers a way to move or review data.
- **Share capture addresses a real mobile friction point.** Starting a company
  or lead capture directly from a shared link can avoid opening the app,
  navigating to a list, and manually copying the URL into a form.

## First-time-user risks

1. **The starting point may not be obvious.** A new user may wonder whether to
   add companies first, add leads first, or begin with an application.
2. **Some concepts need explanation.** In particular, a user may not know when
   something belongs in a touchpoint versus an action, or how a scheduled
   follow-up relates to either one.
3. **The breadth may feel like setup work.** Several sections, filters, and
   settings are valuable over time, but can make the product feel complex
   before the user has recorded their first conversation.
4. **Local storage needs clear expectations.** Users should know that data is
   stored in the browser on the current device, that clearing browser data can
   remove it, and that backups are their responsibility.
5. **Automation expectations should be explicit.** This is a manual tracker:
   it does not read social messages, send outreach, or deliver follow-up
   reminders. Users should learn that early.
6. **Share capture cannot guarantee accurate names.** Page titles and profile
   URL slugs or handles can provide suggestions, but names must remain
   editable and require confirmation.

## Highest-value improvement

Add a short, optional **first-run guide** that helps the user complete one
small, useful workflow:

1. Add or select a target company.
2. Add a lead associated with that company.
3. Record an outreach touchpoint.
4. See how a follow-up or commitment is tracked.

The guide should explain, in plain language, that a **touchpoint** is an
interaction, an **action** is work or a promise, and a **follow-up** is a
scheduled next contact. It should then direct the user to the dashboard or
outreach queue, rather than requiring them to understand every settings page
up front.

The dashboard could reinforce the guide with one clear next step when the
workspace is empty, while leaving the existing detailed views available to
users who already know what they need.

## Assessment of Android share capture

The Android share-target flow is a strong, focused improvement to the first
capture experience:

- It starts from LinkedIn or a company website, where the user already has the
  information they want to save.
- It always asks the user to choose **Add a company** or **Add a lead**.
- It makes extracted names and URLs editable and waits for confirmation.
- It requires a company association for a lead.
- It keeps LinkedIn company URLs in company notes and ordinary website URLs in
  the website field.

It reduces the effort to create a record, but onboarding is still needed to
explain what to do with that record afterward. Actual share-sheet availability
also depends on installing the Job Search PWA in a supporting Android browser.

## Recommendation

Keep the current feature breadth; it supports the product's purpose. Improve
the first-use path before adding more workflow concepts. Prioritize a guided
first record and outreach cycle, concise explanations at the point where
touchpoints/actions/follow-ups are created, and prominent local-storage/backup
expectations.

The Job Search Tracker is best described to a new user as a **private,
local-first workspace for organizing job-search relationships and following
through on outreach**, rather than as an automated job-search platform.

