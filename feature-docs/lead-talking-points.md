# Lead Talking Points

## Status

**Implemented** in the Job Search lead detail view.

## Purpose

Keep manually maintained conversation topics with the lead so they can be
reviewed before outreach without researching the lead's profile again. Talking
points are preparation notes, separate from:

- **Information:** the lead's profile and contact details.
- **Touchpoints:** messages and other interactions that happened.
- **Actions:** work or promises tracked for the lead.

## Lead detail view

The lead detail view separates these areas into tabs: **Information**,
**Touchpoints**, **Talking points**, and **Actions**. The Information tab is
the default. The tab strip supports keyboard navigation and remains horizontally
scrollable on narrow screens.

Talking points are only available within the relevant lead's detail view; no
global talking-points list or automatic message generation is included.

## Data and behavior

Talking points are stored in the `leadTalkingPoints` IndexedDB table, each
linked to exactly one lead. A record contains:

- `leadId`: required lead ID.
- `text`: required manually entered topic.
- `createdAt` and `updatedAt`: timestamps.

Users can add, edit, and delete entries. Text is trimmed and empty entries are
rejected. Newer entries appear first. Removing a lead or its company removes
its talking points in the same deletion transaction.

The database schema is version 18. Job Search backup format version 10 includes
talking points; older backups remain valid and are treated as having none.
Import previews resolve the lead relationship and show text changes as
conflicts rather than overwriting local content without confirmation.
