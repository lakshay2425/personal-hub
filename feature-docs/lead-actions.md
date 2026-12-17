# Lead Actions (Commitments)

## Status

**Implemented.** Tasks are created without a lead, then linked to one or more
leads in a separate step. Status and due date belong to each task–lead link,
not to the shared task.

## Review

Job Search already records outreach in lead touchpoints. A touchpoint captures
an interaction that happened or was drafted, along with its channel, status,
time, and context. It does not represent a separate piece of work the user
promised to do for a lead.

For example, “I’ll write a blog about the Vaultex architecture improvement and
send it to you” should be recorded as an action linked to that lead. It should
be findable in one place without searching chat history. Keep this separate
from touchpoints: the message is the interaction; writing and sharing the blog
is the commitment.

## Recommendation

Use the Job Search **Actions** section to create and track commitments. Keep
task creation separate from lead linking: create a task first without a lead,
then select it in the link tab and search for the lead. Call the per-lead links
“actions” in the UI and describe them as commitments in supporting text. The
underlying task is shared: one task may be linked to several leads.

Each task–lead link may optionally reference the touchpoint where the
commitment was made. A shared task can have a different status and due date
for each linked lead.

### Example

1. In Actions > Create tasks, add “Write a blog about the Vaultex architecture
   improvement.” This task is not linked to any lead yet.
2. In Actions > Link tasks to leads, choose the task, search for the lead, and
   link them. Repeat for each lead who is expecting the deliverable.
3. Optionally add details and a due date. From a lead's detail view, the task
   can be linked to the touchpoint that contains the promise.
4. Find the task in the linked-actions list and under each linked lead. Mark it
   done for a lead when the blog has been shared with that person; other leads'
   statuses remain unchanged.

The lead detail view displays linked actions and provides a shortcut to the
Actions page. Do not require a touchpoint: users may have made the commitment
in a conversation that is not recorded in Job Search.

## Scope and behavior

- The Actions section lists task–lead links, with the lead and company visible
  on every row. A shared task may therefore appear once for each linked lead.
- Default to outstanding actions, ordered by overdue/due date and then creation
  date. Provide filters for status, due date, and lead; include a way to view
  completed and cancelled actions.
- Create and edit tasks without lead links. In a separate tab, search for a
  lead and link an existing task; do not combine creation and linking in one
  form or step.
- Support completing, cancelling, unlinking, and deleting actions. Unlinking
  an action preserves its shared task, even when it no longer has any leads.
- The lead detail shows its actions, with a shortcut to the Actions page. The
  global view and lead detail resolve to the same shared task and the same
  per-lead status record.
- Search should include the action title/details and the linked lead/company.
- Due date is optional. Do not invent a due date or automatically schedule
  outreach when an action is created.
- Completing or cancelling an action must not change the lead's status,
  touchpoints, or follow-up schedule.
- This is a manual tracker, not a chat integration, reminder delivery system,
  or automatic inference from messages.

## Data model

Add a shared `LeadAction` task entity and a `LeadActionLead` link entity. A
unique `(actionId, leadId)` pair prevents duplicate links:

| Entity | Field | Type | Behavior |
|---|---|---|---|
| `LeadAction` | `id` | auto-increment number | Local task primary key |
| `LeadAction` | `title` | string | Required shared task description |
| `LeadAction` | `details` | string | Optional shared context or deliverable notes |
| `LeadAction` | `createdAt`, `updatedAt` | number | Task timestamps |
| `LeadActionLead` | `id` | auto-increment number | Local link primary key |
| `LeadActionLead` | `actionId`, `leadId` | number | Required task and lead relationship |
| `LeadActionLead` | `sourceTouchpointId` | number or null | Optional touchpoint belonging to this lead |
| `LeadActionLead` | `status` | `"open" \| "inProgress" \| "done" \| "cancelled"` | Per-lead status; defaults to `open` |
| `LeadActionLead` | `dueDate` | `YYYY-MM-DD` string or empty | Optional per-lead due date |
| `LeadActionLead` | `createdAt`, `updatedAt` | number | Link timestamps |
| `LeadActionLead` | `completedAt` | number or null | Set when this lead's link becomes done; clear when reopened |

Use fixed statuses initially rather than adding these values to configurable
lead/touchpoint settings. Status belongs only to `LeadActionLead`; the shared
task itself has no status. Validate that a selected source touchpoint belongs
to the same lead. Keep task links independent of touchpoint status: an action
may remain open even when its source message is replied to.

## Implementation details

1. **Persistence:** `LeadAction` and `LeadActionLead` are stored in IndexedDB
   schema version 17. Schema version 18 adds a company LinkedIn URL field and
   backfills existing companies with an empty value.
2. **Repository and hook:** Shared task and per-lead link operations validate
   titles and lead/touchpoint relationships. Status and completion timestamps
   are maintained per link.
3. **UI:** `/job-search/actions` has separate Create tasks and Link tasks to
   leads tabs. The lead-search picker filters by name, role, or company. The
   lead detail lists its actions and links to the Actions page; it does not
   create-and-link a task in one step.
4. **Lifecycle:** Lead/company deletion removes their links but preserves
   shared tasks as unlinked tasks. Deleting a source touchpoint clears its
   optional link without deleting the task–lead relationship.
5. **Backup:** Version 10 exports include shared tasks, task–lead links, and
   talking points. Tasks with no lead links are valid and survive backup
   import/export. Older backups remain importable with no tasks. The additive
   preview remaps IDs and surfaces changed task/link fields for explicit
   conflict resolution.
6. **Verification:** Focused tests cover import classification and validation,
   due-date filtering and ordering, and search across task and lead context.

## Acceptance criteria

- A user can create one “Write a blog about the Vaultex architecture
  improvement” task without a lead, then search and link it to multiple
  intended leads in a separate step.
- The action is visible both in the global Actions section and on that lead.
- Each global-list action identifies its lead and company and links to the lead
  detail.
- Each lead link has its own status and optional due date; changing one link
  does not alter the others.
- A user can optionally connect each lead link to that lead's touchpoint; an
  unlogged conversation does not block creating the task.
- Due dates and statuses make outstanding, overdue, completed, and cancelled
  commitments distinguishable.
- Actions do not create or alter touchpoints, lead statuses, or outreach
  follow-up scheduling.
- Removing a lead/company or unlinking an action preserves tasks that no longer
  have any lead links; removing a source touchpoint preserves the task link and
  clears its optional source reference.
- Existing local data and old backups remain usable, and repeated imports do
  not duplicate the same action.

## Out of scope

- Reading, importing, or syncing private chat messages.
- Automatically generating actions from message content.
- Sending reminders or messages on the user's behalf.
- Replacing the existing touchpoint history or follow-up queue.
