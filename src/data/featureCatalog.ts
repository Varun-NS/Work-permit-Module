import type { FeatureKey } from '../types'

/**
 * What this prototype does, split into behaviour documented in the Helix Sense Work Permit
 * user guide and additions proposed for SoCampus. Shown in "About this demo" and the README.
 * Proposed behaviour that changes the workflow can be switched off (Setup › Field Configuration).
 */
export interface FeatureEntry {
  area: string
  feature: string
  source: 'documented' | 'proposed'
  flag?: FeatureKey
  note?: string
}

export const FEATURE_CATALOG: FeatureEntry[] = [
  // ---- documented in the Helix Sense guide ----
  { area: 'Workflow', feature: 'Requested → Approve → Prepare readiness checklist → Issue permit → Validate → Work checklist → Closed', source: 'documented' },
  { area: 'Workflow', feature: 'Readiness checklist completed "on behalf of vendor" (Yes/No items, comments)', source: 'documented' },
  { area: 'Workflow', feature: '"Are you sure to start the work order?" confirmation before work starts', source: 'documented' },
  { area: 'Workflow', feature: 'Work checklist with signature and spare parts (allocated / used quantity)', source: 'documented', note: 'Signature used when "Vendor photos at completion" is off' },
  { area: 'Workflow', feature: 'Extend: Type (Current Date / Future Date), Type of Request, new Planned Start and End', source: 'documented' },
  { area: 'Workflow', feature: 'Cancel, Review and Print PDF in the Work Permit Actions menu', source: 'documented' },
  { area: 'Create', feature: 'Description, Requestor, Equipment/Space, Work Location, Type of Request, Type of Work, Nature of Work, Planned Start/End, checklist, Vendor, attachments', source: 'documented' },
  { area: 'Create', feature: '"Work Permit created successfully" pop-up with OK', source: 'documented' },
  { area: 'Detail', feature: 'Tabs: Work Permit Overview, Preparedness Checklist, Work Checklist, Spare Parts, Attachments, Status Logs', source: 'documented' },
  { area: 'Detail', feature: 'Header blocks: Requestor, Asset/Location, Status, Actions; Edit / Close; previous / next arrows', source: 'documented' },
  { area: 'Insights', feature: 'Tiles (All, Raised, Approved, Issued, WIP, Closed), charts By Nature of Work and By Vendor, Last 30 Days', source: 'documented' },
  { area: 'Notifications', feature: 'Emails to the authoriser after preparation and to the reviewer after the work checklist', source: 'documented', note: 'Simulated as toasts and a notification list' },

  // ---- proposed additions ----
  { area: 'Access', feature: 'Four demo profiles with role-based actions (no login); only permitted actions are shown', source: 'proposed' },
  { area: 'Access', feature: 'Employee directory with Admin / Normal access; only admins see and open Setup (at least one admin always kept)', source: 'proposed' },
  { area: 'Setup', feature: 'Plain-language "What is this?" help on every Setup screen; every dropdown list on Create Work Permit is managed in Setup', source: 'proposed' },
  { area: 'Access', feature: 'Approval Mapping per permit type (approver, issuer, validator, reviewer), copied onto each permit at creation', source: 'proposed' },
  { area: 'Workflow', feature: '"Pending Review" status between the work checklist and Closed', source: 'proposed', note: 'The guide shows a Review action but not the status name' },
  { area: 'Create', feature: 'Create Work Permit chooser: Enter manually or Scan QR; a scan fills Equipment, Work Location and Vendor (contact person and mobile left for the user)', source: 'proposed', flag: 'qrCreate', note: 'Demo: simulated scanner with sample equipment stickers' },
  { area: 'Workflow', feature: 'Vendor verification at completion: vendor photo and ID card photo (mandatory only when switched on; "Use sample photo" for demos), up to 6 other photos, ID type and number; reviewer confirms the photos at Review & Close', source: 'proposed', flag: 'vendorPhotos', note: 'Replaces the signature while on' },
  { area: 'Workflow', feature: 'Raise Helpdesk Ticket button on checklists when facility items (cleaning, safety precautions) are answered No. Never automatic; one ticket per checklist listing all those items, later ones can be added. Listed on the permit, checklist tabs, status log and print-out. The vendor\'s own items are not included', source: 'proposed', flag: 'helpdeskTickets', note: 'Helpdesk module simulated in this demo' },
  { area: 'Workflow', feature: 'Proof photos on checklist items: a camera button on every readiness and work checklist item (up to 3 photos each, "Use sample photo" for demos); shown on the checklist tabs, the status log and the print-out', source: 'proposed', flag: 'checklistPhotos' },
  { area: 'Workflow', feature: 'Proof photo mandatory for critical checklist items', source: 'proposed', flag: 'checklistPhotosRequired', note: 'Off by default for demos without a camera' },
  { area: 'Workflow', feature: 'Vendor photo and ID card photo mandatory before the work checklist can be submitted', source: 'proposed', flag: 'vendorPhotosRequired', note: 'Off by default for demos without a camera' },
  { area: 'Workflow', feature: 'Request Extension (reason required, quick choices up to the end of site work hours); issuer or approver approves or rejects; requester can withdraw', source: 'proposed', flag: 'extensionApproval', note: 'Replaces the direct Extend while on' },
  { area: 'Workflow', feature: 'Reject a requested permit (reason mandatory)', source: 'proposed', flag: 'reject' },
  { area: 'Workflow', feature: 'Send Back by approver, issuer or validator (reason mandatory); requester edits and resubmits', source: 'proposed', flag: 'sendBack' },
  { area: 'Workflow', feature: 'Suspend (reason mandatory) and Resume after re-confirming the readiness checklist', source: 'proposed', flag: 'suspendResume' },
  { area: 'Workflow', feature: 'Reopen from Pending Review back to Work In Progress (reason mandatory)', source: 'proposed', flag: 'reopen' },
  { area: 'Safety', feature: 'Critical checklist items answered No block submission', source: 'proposed', note: 'Always on' },
  { area: 'Safety', feature: 'Fire watch "done by" and "completed at" mandatory when closing Hot Work', source: 'proposed', flag: 'fireWatchOnClose' },
  { area: 'Time rules', feature: 'Validation allowed only from N minutes before planned start until planned end', source: 'proposed', flag: 'validationWindow' },
  { area: 'Time rules', feature: 'Maximum number of extensions per permit', source: 'proposed', flag: 'extensionLimit' },
  { area: 'Time rules', feature: 'Site work hours: planned start and end (and extensions) inside the allowed hours on the same day; Start Work blocked outside them', source: 'proposed', flag: 'workHours', note: 'Hours editable in Setup › Time Rules' },
  { area: 'Time rules', feature: 'Alert when a permit is still open after the work hours end, to an editable list of people (plus requester and issuer)', source: 'proposed', flag: 'workHours' },
  { area: 'Time rules', feature: 'Automatic expiry of permits whose work has not started; work in progress is never expired, only flagged Overdue', source: 'proposed', flag: 'autoExpiry' },
  { area: 'Time rules', feature: 'Expiry reminder before planned end; "Expiring in the next 2 hours" table', source: 'proposed' },
  { area: 'Create', feature: 'Permit Title (short name used in lists, headings and emails) alongside the Description', source: 'proposed' },
  { area: 'Create', feature: 'Maximum duration per permit type; PO Reference and EHS Hazards fields (switchable)', source: 'proposed' },
  { area: 'Checklists', feature: 'Text, number and photo answers; critical and mandatory flags; checklists edited in Setup › Checklists', source: 'proposed' },
  { area: 'List', feature: 'Filter card, saved filters, CSV Download Report and Download Expiring Today', source: 'proposed', note: 'Layout follows the SoCampus Helpdesk list' },
  { area: 'Navigation', feature: 'Approvals bell (permits waiting for you), My Work Area, notification list', source: 'proposed' },
  { area: 'Detail', feature: 'Detail tabs and Overview fields appear only once they have content (e.g. Work Checklist after it is submitted)', source: 'proposed' },
  { area: 'Layout', feature: 'Several browser windows stay in step, so each role can have its own window in a demo', source: 'proposed' },
  { area: 'Layout', feature: 'Interface scales to the screen size (13" laptops to large monitors and phones)', source: 'proposed' },
  { area: 'Insights', feature: 'Safety & Performance: approved first time, average lead time, finished on time, needed an extension; raised vs closed per day; average time in each stage (longest wait); exceptions; live work by area with simultaneous-work warning; vendor scorecard with CSV download', source: 'proposed', flag: 'analytics', note: 'Worked out from the status log' },
  { area: 'Insights', feature: 'My Insights: per-person activity tiles (e.g. Approved by me, Issued by me) from the status log, with drill-down; Site Overview keeps the whole-site view', source: 'proposed' },
  { area: 'Setup', feature: 'Setup screens: Employees & Access, Approval Mapping, Nature of Work, Checklists, Type of Work, Locations, Equipment, Vendors, Time Rules, Field Configuration', source: 'proposed', note: 'The guide shows a Configuration tab but not its contents' },
  { area: 'Setup', feature: 'Excel on every Setup screen: Download Data, Download Template (dropdowns and instructions) and Upload Excel with a preview of new and changed records; any error stops the upload and nothing is deleted', source: 'proposed' },
]
