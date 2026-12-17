# Job Search Additive Import

## Status

**Implemented for Job Search.** This document describes the additive
preview-and-confirm behavior now used by the Job Search backup importer. The
scope is limited to Job Search; import behavior in other modules is unchanged.

## Goal

Import records from a Job Search JSON backup without clearing or overwriting
existing local data:

- Add records that do not already exist.
- Skip incoming records that match existing records.
- Never replace an existing record silently.
- Preserve relationships between imported companies, leads, applications,
  touchpoints, templates, and achievements.
- Do not import backup settings over the user's local settings.
- Analyze the entire backup and show the user a reviewable preview before
  writing any changes.

This is an **additive import**, not a restore or synchronization operation.
Unchanged matches are skipped. Conflicts are shown separately and require an
explicit user decision before they can change local data.

## Current implementation

Job Search data is stored locally in IndexedDB through Dexie. The database is
`job-search-tracker-db`; its current schema version is 17. The JSON backup
format exported by the application is version 10.

The Job Search importer in
[`features/job-search/repositories/importRepository.ts`](../features/job-search/repositories/importRepository.ts)
analyzes the backup and local IndexedDB records without writing, then presents
the user with a sectioned review. After conflict choices and confirmation, it
applies the selected changes transactionally. New exports include companies,
leads, applications, touchpoints, templates, achievements, shared actions and
their lead links, talking points, and settings.
Activity logs and Product Outreach contacts/interactions are excluded from new
Job Search exports and imports. Older backups containing either field remain
accepted; those fields are ignored and local data is left unchanged.

Database records use auto-incrementing numeric IDs. `bulkPut` treats an
incoming record with an existing ID as a replacement, so removing the table
clears alone would not make the importer additive. Duplicate detection must use
record content, and inserted records need new local IDs.

The schema indexes `companyName` on companies and `companyId` on leads and
applications. Company names are not unique. The existing lead duplicate helper
compares candidates within a company and considers name, email, LinkedIn, and
X profile; additive import matches leads by normalized name and mapped company.

## Proposed import and preview flow

The import has two distinct phases:

1. **Analyze and preview:** Read the backup and current IndexedDB data, classify
   every in-scope incoming record, and show a complete preview. This phase must
   not write to the database.
2. **Apply the reviewed plan:** After the user confirms the preview and resolves
   conflicts, apply the selected changes in one IndexedDB read/write
   transaction. If a database operation fails, the transaction should roll
   back rather than leave a partially imported backup.

The preview should be grouped by section—companies, leads, applications,
touchpoints, templates, and achievements. For each section, show counts and
record-level details under:

- **Already exists:** The incoming record matches a local record and requires
  no change.
- **New:** No matching local record exists; the record will be added if the
  user proceeds.
- **Conflict:** A likely matching record exists, but relevant values differ.
  Explain the local and imported values and require the user to choose what to
  do.

Show relationships (company and lead) in the preview so a user can understand
which records will be connected after import. A record is not silently omitted
from the review: every incoming in-scope record must appear in one category.

The analyzed plan should retain backup-to-local ID mappings for resolved
companies, leads, and templates, and any planned local IDs needed by dependent
records. The apply phase must use those mappings instead of assuming backup IDs
are valid locally.

If IndexedDB changes between preview and confirmation, do not apply a stale
plan that could overwrite newer data. Revalidate the plan inside the write
transaction; if its classifications or conflict choices are no longer valid,
abort and ask the user to review a refreshed preview.

### 1. Validate and normalize the backup

Use the existing backup validation/migration path so supported older backup
versions continue to be accepted. Normalize company and lead values for
matching without modifying the contents of existing records.

### 2. Resolve companies and build an ID map

For each imported company, classify it before making any writes:

1. Find a local company with the same company name, using the agreed
   normalization rule.
2. If found with equivalent data, classify it as **Already exists** and map
   the imported company ID to the local company ID.
3. If found but relevant company data differs, classify it as a **Conflict**.
   Show the differing fields and let the user choose whether to retain the
   local company or update it from the backup. Do not silently overwrite it.
4. If not found, classify it as **New**. If the user proceeds, insert it with a
   fresh local ID and map the imported company ID to that new ID.

This mapping is required before importing dependent records. The backup's
company IDs are only meaningful inside that backup and must not be used as
local foreign keys.

### 3. Resolve leads using the company map

For each imported lead, resolve its company through the analyzed company map,
then query local leads for that local company using the `companyId` index.
Compare the lead name together with the company identity:

- If an equivalent lead exists, classify it as **Already exists** and map the
  imported lead ID to its local lead ID.
- If a lead with the same identity exists but relevant data differs, classify
  it as a **Conflict**, show the differences, and let the user choose a
  resolution. Do not silently replace local lead data.
- If no match exists, classify it as **New**. If the user proceeds, insert the
  lead with the resolved local company ID and a fresh local ID, then record
  the ID mapping.

The company-scoped query uses the existing `companyId` index. Email and social
profile fields are not part of the proposed import identity unless this
specification is revised.

### 4. Resolve applications

Resolve each application's company ID through the company map. Compare the
application using its company, role, and the agreed application-specific
identity fields. Classify equivalent records as **Already exists**, differing
records with the same identity as **Conflict**, and unmatched records as
**New**. Any conflict resolution that changes local data must be explicitly
selected in the preview. New applications are inserted with the mapped
company ID and a fresh local ID.

The application identity is company plus normalized role and job link when a
job link is present. If there is no job link, portal and applied date are used
with the company and role. Company plus role alone could conflate different
openings, so distinct links remain distinct records. Differences in other
application fields appear as conflicts.

### 5. Resolve templates and achievements

Compare templates and achievements by their meaningful text/content, not by
backup IDs or timestamps. Show them in their own preview sections as
**Already exists**, **New**, or **Conflict**:

- A matching local record is preserved unchanged.
- An unmatched record is inserted with a fresh local ID if the user proceeds.
- A same-identity record with different content is shown as a conflict and is
  not silently overwritten.

Touchpoints can reference templates, so imported template IDs are mapped to
their corresponding local IDs. Template identity is type plus normalized
title; achievement identity is normalized title. Differences in the remaining
content fields appear as conflicts.

### 6. Resolve touchpoints and update leads

Resolve each touchpoint's lead ID through the lead map, and its template ID
through the template map. Compare it with touchpoints for that local lead.
Channel, type, and occurrence time, together with the mapped lead, identify the
event. Status, response status, purpose, context, and template reference are
compared to detect state/content conflicts. A repeated event with the same
identity but changed status or response status is not inserted again.

- If the same event and state exist locally, classify it as **Already exists**.
- If no matching event exists, classify it as **New**. In particular, if this
  lead has four existing touchpoints and the backup contains a fifth distinct
  event, show that fifth event as New and add it on top of the four.
- If the same event exists but its state differs, classify it as a
  **Conflict**. For example, an existing LinkedIn connection request may have
  response status `Not accepted`, while the imported version says `Accepted`.
  Show both local and imported values and let the user choose explicitly:
  retain the local state, update the existing touchpoint to the imported
  state, or skip the incoming event. Do not automatically delete a local
  touchpoint or change its status/response status.

If the user chooses to update a conflicting touchpoint, update that existing
local touchpoint rather than inserting a duplicate event. If the user chooses
to retain the local version or skip the incoming event, leave the local
touchpoint unchanged.

When a new touchpoint is imported, update the associated lead's status and
follow-up fields according to the existing Job Search rules and the **local**
settings. Do not import or replace settings from the backup. In particular:

- Status evaluation should use the current local contacted statuses and
  contacted-trigger statuses.
- Initial sent messages, replies, and completed follow-ups should update or
  clear scheduled follow-up fields according to the existing scheduling
  behavior.
- If an imported lead references a scheduled touchpoint, remap
  `scheduledFirstFollowUpTouchpointId` to the new local touchpoint ID.

The import path should not blindly reuse a UI-level touchpoint creation action
if that action also creates duplicate activity logs or otherwise produces
interactive side effects. Import-specific code should perform the necessary
record writes and apply the existing status/follow-up rules within the import
transaction.

### 7. Preserve local settings and derived views

Do not import `listSettings` or `weeklyTargetSettings`; keep local values as
they are. The importer must not clear these tables.

The dashboard and the lead follow-up queue are calculated from stored Job
Search data and should not be imported as separate records. Product Outreach
contacts/interactions belong to a separate section: exclude them from the
Job Search export and import, and do not read, write, or modify their database
records as part of this flow. Ignore legacy Product Outreach fields if they
are present in an older Job Search backup.

## Duplicate and ID rules

- Never use a backup numeric ID as proof that a record is a duplicate.
- Never use `bulkPut` with backup IDs for additive insertion.
- Keep maps from backup IDs to local IDs for companies, leads, templates, and
  touchpoints where other records can refer to them.
- Do not update an existing matched record with imported field values unless
  the user explicitly selects an update in the conflict preview.
- Apply the same matching rules to repeated imports so importing the same
  backup twice does not add the same records twice.
- Preserve imported records that are genuinely distinct, even if some of their
  text fields are the same.

## Data included and excluded

| Data | Proposed behavior |
|---|---|
| Companies | Preview existing, new, and conflicting records; map imported IDs to local IDs |
| Leads | Preview existing, new, and conflicting records using lead name and mapped company |
| Applications | Preview existing, new, and conflicting records using company, role, and job link (or portal and applied date when no link exists) |
| Touchpoints | Preview existing events, new events, and state conflicts; user chooses how to resolve conflicts |
| Templates | Preview existing, new, and conflicting records using confirmed content fields; map IDs for touchpoint references |
| Achievements | Preview existing, new, and conflicting records using confirmed content fields |
| Shared actions and lead links | Preview tasks and each per-lead status link; remap task, lead, and optional source-touchpoint IDs |
| Talking points | Preview per-lead topics; remap lead IDs and require an explicit choice for changed text |
| Job Search list settings | Leave local settings unchanged |
| Weekly target settings | Leave local settings unchanged |
| Activity logs | Excluded from Job Search export/import; leave existing logs unchanged |
| Dashboard / follow-up queue | Derived views; do not import separately |
| Product Outreach contacts/interactions | Separate section; exclude from Job Search export/import and leave unchanged |
| Other modules | Out of scope |

## User experience

Before applying the import, show the complete preview and require explicit
confirmation. Clearly state how many records are already present, will be
added, and have conflicts for every section. The user must resolve conflicts
before applying changes. Update the import confirmation and backup description
to say that import adds new records, skips equivalent matches, and applies only
the conflict resolutions explicitly selected by the user; local settings and
unselected existing records are preserved.

Import failures should be surfaced as import failures, not reported as an
invalid backup when validation succeeded but a database write failed.

## Matching and conflict choices

- Company names and lead names are matched case-insensitively after trimming
  and collapsing whitespace. Leads are matched within the mapped company.
- More than one local record matching an identity is ambiguous; analysis stops
  with an error asking the user to resolve the local duplicates first.
- Applications use company, normalized role, and job link; without a job link,
  portal and applied date complete the identity.
- Touchpoints use mapped lead, channel, type, and occurrence time as identity.
  Status and response status are compared as values, not used to distinguish
  separate copies of the same event. A status difference is therefore shown as
  a conflict (for example, LinkedIn connection response `Not accepted` locally
  versus `Accepted` in the backup).
- Shared actions use normalized title and creation time as identity. Their
  per-lead links are matched by the mapped action and lead IDs; status, due
  date, and optional source touchpoint are compared as link-specific values.
- Talking points use the mapped lead and original creation timestamp as
  identity. Changed text is a conflict; distinct points created at different
  times remain separate entries.
- Templates use type and normalized title as identity. Achievements use
  normalized title. Other meaningful fields are shown when they differ.
- For any conflict, the user must choose either **Keep existing** or **Update
  existing with imported values**. Keeping the existing touchpoint skips the
  incoming conflicting event; it does not delete the local touchpoint. New
  unmatched touchpoints are added alongside existing events.
- New touchpoints and explicitly updated touchpoints recalculate the associated
  lead's status/follow-up fields using local settings. Backup settings are not
  imported.
- Activity logs are excluded from Job Search export/import and left unchanged.
  Product Outreach contacts/interactions are also excluded; the Job Search
  importer does not read or write their tables. Legacy backup fields are
  ignored.

## Verification coverage

Implementation tests should cover:

- Importing a backup adds a new company and its leads/applications with correct
  local company IDs.
- Importing an existing company maps to its local ID without replacing its
  fields.
- The preview lists every in-scope incoming record as already existing, new, or
  conflicting before any database write occurs.
- Confirming a preview adds only selected new records; cancelling it performs
  no writes.
- A company, lead, application, template, or achievement conflict is visible
  and does not change local data unless the user selects an explicit resolution.
- A lead with the same name at the same company is skipped, while the same
  name at a different company is distinct.
- A LinkedIn connection request whose response status differs (for example,
  `Not accepted` locally and `Accepted` in the backup) is shown as a conflict
  and changes only according to the user's selection.
- A genuinely new fifth touchpoint is shown as New and is appended when the
  lead already has four touchpoints.
- Reimporting the same backup adds no duplicate companies, leads,
  applications, templates, achievements, touchpoints, actions, or talking
  points.
- New touchpoints for an existing lead are added once and update status and
  follow-up fields using local settings.
- Local settings remain unchanged.
- Activity logs and Product Outreach records remain unchanged and are absent
  from newly exported Job Search backups.
- A database failure rolls back the import rather than leaving only some
  related records imported.
- Product Outreach records are excluded from Job Search backup export/import
  and remain unchanged; other modules remain unchanged.
