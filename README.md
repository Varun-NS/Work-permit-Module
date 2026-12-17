# SoCampus Work Permit — clickable prototype

A clickable prototype of a Work Permit (permit-to-work) module styled to match SoCampus. The workflow follows the Helix Sense Work Permit user guide, and the visual design follows the SoCampus Helpdesk screens. It is built for a live demo where one presenter switches between four profiles to play every role.

There is no login, no backend and no real email. All data is sample data kept in your browser.

> **Demo only.** Approvals, issues and validations recorded here are not real safety authorisations. This is stated in the footer, in *About this demo*, and as a watermark on printed permits.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also printed as a "Network" address for phones on the same Wi-Fi)
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

Requires **Node 20.19+ or 22.12+** (Vite 8). Developed on Node 25. `package.json` names Node 22 for Vercel; on other versions `npm install` only prints an "EBADENGINE" warning, which is safe to ignore.

### Use the code on another computer

The code is kept in a GitHub repository (branch `main`).

```bash
git clone https://github.com/<your-username>/socampus-work-permit.git
cd socampus-work-permit
npm install
npm run dev        # http://localhost:5173
```

- **Get later changes:** `git pull`, then `npm install` again if `package.json` changed.
- **Send your changes back:** `git add -A`, `git commit -m "what changed"`, `git push`.
- **Demo data does not travel with the code.** Permits, settings and photos live in each browser (localStorage and IndexedDB). A new computer, or a different browser, starts with fresh sample data.
- `node_modules`, `dist`, `.vercel` and `.env*` files are not in the repository. `npm install` recreates `node_modules`. To deploy from the new computer, run `npx vercel` once and link it to the existing Vercel project.

## Deploy to Vercel

The app is a static site, so no server or database is needed. `vercel.json` already contains everything Vercel needs:
- **Build:** framework Vite, install with `npm ci`, build with `npm run build`, output in `dist/`.
- **Rewrites:** every path is sent to `index.html`, so direct links like `/work-permits/…`, `/setup?tab=vendors` or the print page work after a refresh.
- **Caching:** hashed files in `/assets` are cached for a year.
- **Security headers:** `nosniff`, `strict-origin-when-cross-origin` referrer policy, and `X-Frame-Options: DENY`.

`package.json` pins Node to `22.x` (Vite 8 needs 20.19+ or 22.12+).

**Option A: from GitHub (recommended, auto-deploys on every push)**
1. Push the code to GitHub (see *Use the code on another computer*; `node_modules` and `dist` are ignored).
2. In Vercel: **Add New… › Project › Import** the repository. Leave the settings as detected, then **Deploy**.

**Option B: from your computer**
```bash
npx vercel        # first time: log in, link the project, creates a preview URL
npx vercel --prod # publish to the production URL (run again after every change)
```

**Good to know**
- **Data stays in each visitor's browser.** Everyone who opens the link gets their own copy of the sample data. Changes made by one person are not seen by others, and *Reset demo data* only affects your own browser. Shared data would need a backend (for example Supabase), which is a later step.
- **Restricting the link:** for a private demo, turn on *Deployment Protection* (password or Vercel login) in the Vercel project settings.
- **Plan:** Vercel's free Hobby plan is for non-commercial use. Use a Pro or team plan for company demos.

---

## Demo profiles and access

Switch profiles from the user menu (top right). The app remembers the last profile you used. The switcher shows only these four demo profiles.

| Profile | Designation | Permit work | Access |
|---|---|---|---|
| Ravi Kumar | FM Supervisor | **Requester:** create; edit or resubmit while Requested; Prepare Checklist; Start Work; Perform Work Checklist; Request Extension (or Extend, if approval is off); Cancel | **Admin** |
| Priya Menon | Site FM Manager | **Approver:** Approve, Reject, Send Back (and Approve / Reject Extension if Setup names the approver). **Reviewer:** Review & Close (with the vendor photo check), Reopen | **Admin** |
| Arjun Rao | HSE Officer | **Issuer:** Issue Permit, Send Back to Approved, Suspend, Resume, Approve / Reject Extension | **Admin** |
| Meena Iyer | Shift Engineer | **Validator:** Validate, Send Back to Prepared | **Admin** |

- **Approver, issuer, validator and reviewer** come from *Approval Mapping* (per Nature of Work). The mapping is copied onto each permit when it is created, so later changes in Setup affect only new permits.
- **Creating permits** is Ravi-only in this demo. For other profiles the Create button is disabled with a tooltip.
- **Admin vs Normal access** is set per person in *Setup › Employees & Access*:
  - **Admin:** sees the **Setup** item in the left menu (and a Setup card on Home) and can open Setup.
  - **Normal:** does all their permit work but cannot open Setup. Opening `/setup` directly shows "Setup needs Admin access" with a button to switch to an admin.
  - By default **all four demo profiles are Admin**, so everyone can open Setup during the demo. Any of them can be switched to Normal in Setup. At least one demo profile always keeps Admin, so Setup can never be locked out.
- **Role labels** shown under names, e.g. "Site FM Manager (Approver, Reviewer, Admin)", are worked out from Approval Mapping and access, so they change when Setup changes.

User menu extras:
- **About this demo:** documented vs proposed features, with the current on/off state of each switch.
- **Reset demo data:** regenerates all sample data relative to the current time. Your current profile and saved filters are kept, and uploaded files are removed.

### Presenter tips
- Sample dates are relative to when they were generated. On a later day a banner offers **Refresh demo data**.
- Saved data is upgraded automatically when the app changes; permits are never lost. New *sample* defaults (for example, all four profiles being Admin) only appear after **Reset demo data**, both locally and on the Vercel site.
- **Demo clock:** add `?clock=+90` to any URL to move the app clock forward 90 minutes. This lets you show reminders and expiry. A purple banner shows the shift; use "Back to real time" or `?clock=0` to return.
- Suggested demo script:
  1. Ravi: **Create Work Permit** → **Scan QR** (or Enter manually) → fill the rest for Hot Work → success pop-up → open the permit.
  2. Priya: Approve.
  3. Ravi: Prepare Checklist. Answer "Fire extinguisher placed at site" **No** to show the block, then Yes. Tap the **camera** button on that item and add a proof photo (**Use sample photo** without a camera). Answer "Smoke detectors in the area isolated by BMS team" **No** and click **Raise Helpdesk Ticket** in the blue strip at the bottom (optional; it does not block submission).
  4. Arjun: Issue Permit.
  5. Meena: Validate.
  6. Ravi: Start Work, then Perform Work Checklist. Choose the ID type and add the vendor photo and ID card with **Use sample photo**, or a real photo (phones open the camera).
  7. Priya: Review & Close, ticking "vendor photo and ID card checked" and entering the fire watch details. Open **Status Logs** to see every step (8 lifecycle entries plus a line when a Helpdesk ticket is raised or added to), then **Print PDF**.

---

## Sample data

Created on first load and on Reset. Every sample permit is driven through the real state machine, so its status log is genuine.

| Ref | Title | Status | Nature of Work | Notes |
|---|---|---|---|---|
| WP-00001 | Welding of exhaust support bracket in DG room | Closed | Hot Work | Full cycle with fire watch, PDF attachment, sample photo, proof photos on two critical readiness items, spare parts, vendor photo + ID card (checked at closure) |
| WP-00002 | Fire pump suction sump cleaning | Rejected | Confined Space | Rejected with a reason |
| WP-00003 | Lift 4 machine room hoist beam inspection | Cancelled | Work at Height | Cancelled after approval |
| WP-00004 | Thermography scan of LT Panel B | Expired | Electrical | Issued but never validated; expired by the system |
| WP-00005 | AHU-03 pre-filter and bag filter replacement | Requested | Civil and Others | Waiting for Priya |
| WP-00006 | Replacement of 400 A MCCB in LT Panel B | Requested | Electrical | Sent back to Ravi |
| WP-00007 | Chiller 1 header pipe flange welding | Approved | Hot Work | Emergency request |
| WP-00008 | DG Set 2 battery bank replacement | Prepared | Electrical | Waiting for Arjun |
| WP-00009 | Lift 4 governor rope replacement | Issued | Work at Height | Inside the validation window |
| WP-00010 | Fire pump suction tank internal inspection | Issued | Confined Space | Tomorrow; validation not open yet |
| WP-00011 | AHU-03 blower motor replacement | Validated | Electrical | Waiting for Ravi to start work |
| WP-00012 | Chiller 1 refrigerant line brazing | Work In Progress | Hot Work | Ends 30 minutes after generation (expiry reminder) |
| WP-00013 | Partition wall crack repair near workstation W-27 | Work In Progress | Civil and Others | Extended once through Request → Approve (Space permit) |
| WP-00014 | Terrace handrail welding repair | Pending Review | Hot Work | Close needs the vendor photo check and fire watch details. "Area cleaned" was answered No and Ravi raised Helpdesk ticket **HD-10421** (Housekeeping) |
| WP-00015 | Facade flood light replacement, east elevation | Suspended | Work at Height | Suspended during work (wind speed) |

Each sample permit also has a fuller description (scope and method).

Lists:
- **Nature of Work:**

  | Name | Max length | Fire watch on close |
  |---|---|---|
  | Hot Work | 8 h | Yes |
  | Electrical | 10 h | No |
  | Work at Height | 10 h | No |
  | Confined Space | 6 h | No |
  | Civil and Others | 12 h | No |

  Each has its own readiness checklist, and all share the Work Permit Checklist.
- **Other lists:**
  - 6 types of work (Mechanical, Electrical, Civil, HVAC, Plumbing, IT).
  - 11 locations in 3 buildings (Utility Block, Tower-1, Tower-2).
  - 6 equipment items (DG Set 2, AHU-03, LT Panel B, Chiller 1, Lift 4, Fire Pump).
  - 4 vendors (Coolair HVAC Services, Spark Electricals, BuildRight Civil Works, SafeLift Elevators).
- **Employees:** the 4 demo profiles (all Admin by default) plus Anita Desai, Karthik Subramanian and Farah Sheikh, who are directory-only with Normal access.
- **Rules:**
  - Extension approval: on; the issuer decides.
  - Site work hours: 07:00 to 21:00, same day. Alerts go to Priya Menon and Arjun Rao, plus each permit's requester and issuer.
  - Validation window: 60 min before the planned start.
  - Expiry reminder: 30 min before the planned end.
  - Maximum extensions: 2.
  - All proposed features are on, except **Vendor photos mandatory** (off, so the demo can continue without a camera). See *Switches and defaults* under Setup.

---

## Screens

### Home
Shortcut cards (Work Permit, Create Work Permit if allowed, Insights, My Work Area, and Setup for admins), plus a *Waiting for you* list.

### Work Permit list
- **Filter** opens the filter card: Select Site Name, Permit Type, Type of Work, Type of Request, Status, Permit Id, Vendor, Date Wise (Planned Start / Created On), From, To, Requestor and Asset. Fields apply when you click **Search**. An invalid date range is blocked.
- **Permit Id** accepts `12`, `WP-00012` or `#WP-00012`. A plain number matches that permit exactly.
- **Applied filters** appear as removable chips and are kept in the URL, e.g. `/work-permits?status=Issued`.
- **Save Filter / Saved Filters:** named filters kept in this browser. They survive Reset demo data.
- **Download Report:** a CSV of every permit matching the filter, across all pages, with title, description, requestee, vendor, location, planned and actual times, and the people involved.
- **Download Expiring Today:** open permits whose planned end is today (IST).
- **Table:** the title in bold with a two-line description (full text on hover), coloured status under each ID, an "Ends in…" or "Overdue" tag, pagination (10/25/50 rows), and horizontal scroll on narrow screens.

### Create / Edit Work Permit
- **Enter manually or Scan QR:** every *Create Work Permit* button opens a small chooser. This covers Home, the drawer, the Work Permit list and Insights.
  - **Enter manually** opens the empty form.
  - **Scan QR (demo)** shows a camera view with a moving scan line for about 2 seconds, then "QR code detected". It shows the QR code, equipment, location and vendor, with **Scan again** and **Continue**.
  - Each scan picks the next of six sample equipment stickers, for example `SC-EQ-CH1-0107` for Chiller 1 with Coolair HVAC Services. No real camera is used.
  - **Continue** opens the form with **Equipment**, **Work Location** and **Vendor** filled in, each marked "Filled from QR …", and a green notice at the top.
  - The vendor **Contact Person** and **Contact Mobile** stay empty for the requester to enter, together with everything else.
  - On the form, **Scan equipment QR** (or **Scan another QR**) does the same without leaving the page.
  - An unknown code (`/work-permits/new?qr=…`) shows a notice to fill the details in manually. Equipment that is inactive in Setup is never offered by the scanner.
  - Switch it off in *Setup › Field Configuration › Scan QR on Create*; Create then opens the form directly.
- **User Details:**
  - *Requestee = Self* uses the current profile's read-only name, email and mobile.
  - *Requestee = Other* suggests people from the employee directory, and picking one fills in their email and mobile. You can also type any name. Name and mobile (10 digits) are required; email is optional but validated.
- **Asset Details:** Equipment (active equipment only), or Space with Building → Floor → Location (active locations only). Work Location fills in automatically.
- **Permit Details:**
  - Type of Request, Type of Work and Nature of Work.
  - **Title** (required, 5–80 characters): a short name for the work, e.g. "Chiller 1 header pipe flange welding". It names the permit everywhere: lists, the page heading, emails and reminders, the Approvals bell, Home, Insights and the print-out.
  - **Description** (required, up to 1,000 characters): the fuller detail, i.e. scope, method, equipment and anything the team should know.
  - **Planned Start / End:** a date picker plus a separate time list (24-hour, 15-minute steps). Clicking anywhere in a date field opens the calendar; this applies to every date field in the app. Past days are greyed out, and the end defaults to the start date.
  - When **site work hours** are on, the time list only offers times inside the hours. The end date is limited to the start day, and a hint shows the hours.
  - The read-only checklists for the chosen Nature of Work, and PO Reference (if switched on).
- **Approval Details:** read-only, from Approval Mapping.
- **Vendor Details:** choosing a vendor fills in the contact person and mobile from the vendor list, and both can be changed. After a QR scan they are left empty to be entered. Number of workers is optional.
- **EHS Details:** Hazards and Precautions (if switched on).
- **Document:** PNG, JPG or PDF, up to 2 MB each and 5 files, stored in IndexedDB.
- **Validation:**
  - Mandatory fields.
  - End after start, and within the maximum length for the Nature of Work.
  - Start and end inside the site work hours, on the same day (if switched on).
  - Start not in the past.
  - Valid mobile numbers.
  - Options deactivated in Setup are refused.

  The form scrolls to the first problem.
- **After saving:** a success pop-up shows the new reference, and the approver is emailed (simulated).
- **Edit:** only the requester, only while Requested. After a send-back, the button reads **Resubmit** and the approver's comment is shown at the top.

### Permit detail
- **Title bar:** Edit, **Print PDF**, Close, and previous/next arrows.
- **Banners:** sent back, suspended, rejected, cancelled, expired, extension requested (with the reason and who must decide), ending soon or overdue. They refresh every 30 seconds.
- **Header card:** Requestor, Asset/Location, Status (with who acts next), and the **Work Permit Actions** menu.
  - The menu lists only what the current profile may do at this status, plus Print PDF.
  - Blocked actions are greyed out with the reason, e.g. "Validation opens at 08:00" or "Maximum of 2 extensions reached".
  - With nothing to do, the menu is disabled and its tooltip says who must act next.
- **Tabs appear only once they have content:**
  - always: Work Permit Overview and Status Logs (newest first; automatic entries such as expiry and work-hours alerts are shown by **System**);
  - after the readiness checklist is submitted: Preparedness Checklist;
  - after the work checklist is submitted: Work Checklist;
  - once parts are recorded: Spare Parts;
  - only if files are attached: Attachments (preview and download).

  If you move to a permit that doesn't have the tab you were on, the page switches to Overview. Inside Overview, Actual Start/End/Duration appear once work has started, Extensions once extended, and PO Reference and Hazards only if filled in. The print-out likewise leaves out checklists that haven't been submitted.

### Action pop-ups
- **Confirm or reason pop-ups:** Approve, Issue Permit, Validate, Start Work ("Are you sure to start the work?") and Withdraw Extension Request take an optional comment. Reject, Send Back, Suspend, Cancel and Reopen require a reason.
- **Readiness checklist (Prepare):**
  - Yes/No toggles, text, number and photo answers.
  - A comment per item and a red **Critical** tag.
  - **Helpdesk ticket (button):** items that are facility issues (cleaning, safety precautions such as extinguishers, barricading, isolation, ventilation) carry a blue **Helpdesk** tag. Nothing is raised automatically. When at least one of them is answered **No**, a strip above Submit shows how many, with a **Raise Helpdesk Ticket** button. **One ticket covers the whole checklist** and lists every facility item answered No, with its comment. The pop-up "Ticket HD-10422 has been generated in Helpdesk" shows the items, category (Housekeeping / Safety precaution / Facility), location, "Assigned to: Facility Helpdesk team" and who raised it. If more items are answered No later, the button returns as **Add to HD-10422** and adds them to the same ticket. The vendor's own items (their tools, PPE, harness, competence) have no tag and are never on a ticket. Raising a ticket is optional, and a critical item answered No still blocks submission. The same applies on the Resume re-check and the work checklist. After submission, the requester, approver, issuer, validator or reviewer can still raise it from the permit's checklist tab until the permit is closed.
  - **Proof photos:** a camera button on every item opens a photo strip. Add up to 3 photos per item with *Take / upload photo* (the rear camera on phones) or **Use sample photo**; tap × to remove one. A small count shows on the camera button. They are optional by default; turn on *Setup › Field Configuration › Proof photo mandatory for critical items* to require one on every critical item. The same proof photos are available on the Resume re-check and the work checklist items.
  - An "answered" counter, e.g. "7/7 answered · 3 critical".
  - A critical item answered **No** blocks submission and names the item.
- **Resume:** the same checklist (with proof photos), starting **blank**. Every item must be checked again before suspended work resumes.
- **Work checklist:** checklist items and remarks, and a **spare parts** editor (a part name is required and used cannot exceed allocated). Then:
  - **Vendor verification** (default; replaces the signature):
    - The vendor person's name (pre-filled from the permit's contact person) and the **ID type** (Aadhaar, Company ID card, Driving Licence, PAN card, Voter ID, Other) are required; the ID number is optional.
    - **Vendor photo** (1) and **ID card** photos (up to 2, front and back). These are **optional by default** in this demo; turn on *Setup › Field Configuration › Vendor photos mandatory* to require them.
    - **Other photos** (optional, up to 6, each with a caption): gate pass, completed work and so on.
    - Each group has *Take photo* (the rear camera on phones) and **Use sample photo**. The sample button adds an illustrated, clearly labelled sample: a person, an ID card with the entered name, or a site photo with a caption. Thumbnails can be enlarged or removed.
    - Photos are downscaled and stored in IndexedDB, and photos from a cancelled pop-up are deleted.
  - **Signature** (mouse, pen or finger, with Clear), as in the Helix guide, when *Setup › Field Configuration › Vendor photos at completion* is off.
- **Photo answers:**
  - On phones, the photo button opens the rear camera.
  - Photos are downscaled to at most 1280 px JPEG and stored in IndexedDB.
  - Photos taken in a pop-up that is then cancelled are deleted.
- **Request Extension** (when *Extension approval* is on, the default):
  - The same form as Extend, plus a mandatory **"Why is more time needed?"**.
  - Quick choices: **+30 min**, **+1 hour**, **+2 hours** and **Until 21:00 (end of work hours)**. Only choices that fit inside today's site work hours and the maximum length are shown.
  - If the permit already runs to closing time, the pop-up says no more time is available today and suggests Future Date.
  - The request waits on the permit: an amber banner shows it, and it appears in the decider's Approvals bell, Home and My Work Area. The planned window does not change until it is approved.
  - The **issuer** decides by default; Setup can make it the **approver**.
  - **Approve Extension** shows the current and requested windows, the extra time and the reason, and re-checks the rules. A request whose time has passed can only be rejected.
  - **Reject Extension** needs a reason.
  - The requester can **Withdraw Extension Request**. Only one request can wait at a time.
  - A waiting request ends automatically if the permit moves on (work submitted, suspended, cancelled or expired).
- **Extend** (direct, as in the Helix guide; shown when *Extension approval* is off):
  - Type (Current Date / Future Date), Type of Request, and new Planned Start and End.
- **Both:**
  - Limited to the maximum number of extensions and the maximum length.
  - With site work hours on, the new window must fit inside the hours on one day, and the time list only offers those hours.
- **Review & Close:** shows the vendor verification (name, ID and all photos). When photos were taken, the reviewer must tick **"I have checked the vendor photo and ID card"**; this is recorded as "Checked by …" on the permit, in the status log and on the print-out. Hot Work also needs "Fire watch done by" and "Fire watch completed at". The date has a calendar; the time is typed to the exact minute, and the arrow keys or the clock icon change it minute by minute. It cannot be before the work ended or in the future.
- **Feedback:** checklist submissions end with a green-tick pop-up showing the new status and who was emailed. Other actions show notifications.
- **Phones:** the checklist pop-ups open full-screen below 640 px, with fixed header and footer and stacked spare-part cards.

### Insights
A switch at the top chooses between two views:
- **My Insights** (default): what the **current profile** did, counted from the status log.
  - The date range is "Activity in": Today, Last 7/30/90 Days, All Time or Custom.
  - A live *Waiting for my action* tile is followed by tiles for that person's responsibilities:
    - Ravi: Raised by me, Checklists prepared, Work started, Work checklists submitted, Extensions by me (requested or direct), Cancelled by me.
    - Priya: Approved by me, Rejected by me, Sent back by me, Closed by me, Reopened by me, Extension requests decided (counts only if Setup makes the approver decide).
    - Arjun: Issued by me, Sent back by me, Suspended by me, Resumed by me, Extension requests decided.
    - Meena: Validated by me, Sent back by me.
  - Clicking a tile or a chart bar lists those permits below.
  - The charts ("My Permits by Nature of Work / by Vendor") and *My permits expiring in the next 2 hours* only include permits the person is involved in.
- **Site Overview:** the whole site, for permits raised in the date range.
  - Tiles: All, Raised, Approved, Issued, WIP, Closed, Expired and Suspended. Clicking a tile opens the filtered list.
  - Charts: By Nature of Work and By Vendor. Clicking a bar opens the filtered list.
  - *Expiring in the next 2 hours* covers all open permits.
- Every chart has a **Table** toggle for accessibility.
- **Safety & Performance** (proposed ⚙︎, *Setup › Field Configuration › Safety & Performance analytics*, on). Shown below the expiring list in both views. Everything is worked out from each permit's status log; nothing extra is recorded. It uses the same permits as the view: raised in the date range for Site Overview, or the ones you worked on for My Insights. Clicking any tile, bar or row lists the permits above.
  - **Tiles:**
    - *Approved first time*: the share of decided permits that were never rejected or sent back. Opens the ones that were.
    - *Avg lead time*: from raised to work started.
    - *Finished on time*: work checklist submitted by the planned end (including approved extensions). Work still running past its end counts as late. Opens the late ones.
    - *Needed an extension*: the share of started permits that were extended.
  - **Raised vs closed per day** (per week for ranges over 31 days): whether closing keeps up with new requests.
  - **Average time in each stage:** waiting for approval, readiness checklist, waiting to be issued, validated, started, work on site, waiting for review. It names the longest wait and who it waits on. Only finished stays are counted. The table view adds the longest single stay.
  - **Exceptions:** rejected, sent back, suspended, open after work hours, reopened, extension rejected, cancelled, expired, Helpdesk tickets raised. The table shows how many permits and how many times.
  - **Live work by area** (Site Overview only, ignores the date range): issued, validated, in-progress and suspended permits grouped by building and floor. Two or more on the same floor are flagged *Simultaneous work*, or *Same location* when they share a location.
  - **Vendor scorecard** (Site Overview only): permits, closed, average work time, finished on time (below 80 % in red), extended, suspended, open after hours, rejected or sent back. *Download Scorecard* saves a CSV.

### My Work Area
- Counts at the top, then:
  - *Waiting for my action*, with a "Your Action" column;
  - *Raised by me*;
  - *Notifications*: each tagged **Email**, **Reminder**, **Expiry** or **After hours**; unread highlighted, an "Unread only" filter and "Mark all as read". Clicking a notification opens the permit and marks it read.
- **One "waiting" number everywhere:** these all show the same count of permits whose next step belongs to the current profile:
  - the Approvals bell;
  - the red badge on *My Work Area* in the left menu;
  - Home;
  - the My Work Area tile and table;
  - the Insights *Waiting for my action* tile.

  Unread notifications are counted separately.

### Notifications and reminders
- **Simulated emails:** every action stores a notification for the next actor and the requester, never the person who acted, and shows "Email sent to …". No real email is sent.
- **Reminders:**
  - When a permit is within the expiry-reminder window of its planned end, a reminder goes to the requester and the next actor.
  - Work in progress past its end gets one **overdue** reminder.
  - Each reminder fires once.
- **Site work hours alert:**
  - When the day's work hours end (e.g. 21:00), every permit still open raises one alert. "Open" means not Closed, Rejected, Cancelled or Expired.
  - The alert goes to the people listed in *Setup › Time Rules › Site work hours*, plus the permit's requester and issuer (if switched on).
  - Demo profiles get it in My Work Area (tag "After hours"); everyone else gets the simulated email. A red notification names everyone alerted.
  - A **System** "Work hours alert" entry is added to the permit's status log, listing who was alerted.
  - Each permit alerts once per day. Try it with `?clock=+N`, moving the clock past the closing time.
- **On-screen notifications** (success, email sent, reminder, errors) appear at the **top centre** below the header, with a heading and an icon. They are click-through (only × takes clicks), and they last 5–8 seconds; reminders stay longest.
- **Approvals bell:** permits waiting for you, with the next step for each, plus links to My Work Area and Notifications.

### Print PDF
Opens an A4 layout in a new tab and starts the print dialog once all photos (or the signature) have loaded; choose "Save as PDF" to download. The Sign-off table shows the sign-off in force: a step that was sent back shows as Pending until it is done again, and steps a rejected, cancelled or expired permit never reached show as Not done.

It includes:
- permit information, vendor and schedule;
- a sign-off table showing who did each step and when;
- both checklists with photos and remarks, plus the vendor verification photos with who checked them (or the signature on older permits);
- spare parts, attachments and the full status log;
- a **"DEMO – NOT A VALID PERMIT"** watermark and a footer disclaimer.

Add `?autoprint=0` to the print URL to view it without opening the dialog.

---

## Setup (admins only)

Open it from the single **Setup** item in the left menu. All ten screens are tabs in one bar, which wraps onto a second line on narrow screens:

**Employees & Access · Approval Mapping · Nature of Work · Checklists · Type of Work · Locations · Equipment · Vendors · Time Rules · Field Configuration**

Every screen has:
- a **"What is this?"** note with examples (it can be hidden);
- Group/Site with Search/Reset;
- a *Summary (n)* table with S.No, View Detail, a Status toggle, Edit and pagination;
- an **+ Add** button;
- **Download Data**, **Download Template** and **Upload Excel** links (see *Excel download and upload* below).

Items are never deleted; they are switched off, so old permits keep their history. Saves end with a green-tick success pop-up. If a save is blocked, an error box beside **Save** says what to fix.

| Screen | What it holds | Rules |
|---|---|---|
| Employees & Access | Name, employee ID, designation, email, mobile, **Admin / Normal** access | Unique employee ID and email; valid mobile. Demo profiles: only access can change, always active. At least one demo profile stays Admin; a warning appears before removing your own admin access |
| Approval Mapping | Approver, issuer, validator, reviewer per Nature of Work | Only the four demo profiles can be chosen. Warnings when the issuer is also the validator, or the approver is also the issuer. Switching a mapping off blocks new permits of that type |
| Nature of Work | Name, maximum length (1–24 h), fire watch on close, readiness and work checklists | Unique name. A new one gets a default mapping (Priya / Arjun / Meena / Priya). Inactive ones disappear from Create |
| Checklists | Name, type (Readiness / Work), items | Add, edit, reorder (↑/↓) and delete items. Answer types: Yes/No, Text, Number, Photo. Only Yes/No items can be Critical, and Critical implies Mandatory. The **Helpdesk** column marks facility items whose No can go on the checklist's Helpdesk ticket (Yes/No only; leave it off for the vendor's own items); the Summary shows how many each checklist has. A checklist used by an active Nature of Work cannot be switched off. Advice shown when a readiness checklist has no critical item |
| Type of Work | Trade names | Unique name |
| Locations | Building › Floor › Location code (+ optional block) | Building and floor suggested as you type; unique code. A location with active equipment cannot be switched off |
| Equipment | Name, category, location | Unique name; category suggested; location picked Building › Floor › Location |
| Vendors | Name, contact person, mobile | Unique name; valid mobile. The contact fills in on Create |
| Time Rules | **Extension approval**: on/off, and who decides (Issuer or Approver). **Site work hours**: allowed hours (15-minute steps), the people to alert if work is not closed by the end time (picked from Employees, shown as removable chips), and "also alert the permit's requester and issuer". Also: validation window (0–240 min), expiry reminder (5–240 min), maximum extensions (1–5), automatic expiry | Work hours: end after start, at least 1 hour, at least one active person to alert. Switching off a safety rule asks for confirmation |
| Field Configuration | Vendor photos at completion, Vendor photos mandatory (off by default), Proof photos on checklist items, Proof photo mandatory for critical items (off by default), Helpdesk tickets from checklists, Scan QR on Create, Safety & Performance analytics, PO Reference field, EHS Details section, Reject, Send Back, Suspend/Resume, Reopen, Fire watch on closure | Rows tagged *Proposed*; switching off a safety control asks for confirmation |

### Excel download and upload

Every Setup screen has three links at the top of its table:

- **Download Data:** the current records as `.xlsx`, in the same layout as the template, so the file can be edited and uploaded again.
- **Download Template:** an empty `.xlsx` with the headings (required ones marked \*), dropdowns for fixed choices and existing records, and an *Instructions* sheet with examples. For Time Rules and Field Configuration the setting names are already filled in.
- **Upload Excel:** reads the filled file and shows a preview: how many records are new, updated or unchanged, what changes in each (old → new), and warnings such as a safety control being switched off. Nothing is saved until **Confirm Upload**.

| Screen | One row is | Matched by |
|---|---|---|
| Employees & Access | an employee | Employee ID |
| Approval Mapping | a Nature of Work | Nature of Work |
| Nature of Work | a permit type | Nature of Work |
| Checklists | a question (repeat the checklist name and type on each row) | Checklist Name + Question |
| Type of Work | a type of work | Type of Work |
| Locations | a location | Location Code |
| Equipment | an equipment item | Equipment Name |
| Vendors | a vendor | Vendor Name |
| Time Rules, Field Configuration | a setting | Setting |

Rules:
- A match is updated; anything else is added. **Nothing is deleted**: records not in the file stay as they are. To rename a record, use Edit on the screen, because a changed name in Excel is a new record.
- Blank optional cells keep the current value (or use the default for a new record). Blank required cells are errors.
- The same checks as the on-screen forms apply (unique IDs and emails, mobile numbers, locations in use, at least one admin, limits on time rules…). If any row has an error, the preview lists the row, column and problem, and **nothing from the file is saved**.
- Suggested order for a new site: Locations → Equipment; Checklists → Nature of Work → Approval Mapping; the rest in any order.
- `.xlsx` only, up to 5 MB and 2,000 rows. The file is read in the browser and is not sent anywhere.

### Switches and defaults

Every proposed behaviour can be switched in Setup. The live state of each is also listed in *About this demo*.

| Setting | Where | Default | When off |
|---|---|---|---|
| Site work hours (07:00–21:00, alerts) | Time Rules | On | Any time of day; no after-hours alert |
| Extension approval (issuer decides) | Time Rules | On | Requester extends directly (Helix guide) |
| Validation window (60 min) | Time Rules | On | Validate at any time |
| Expiry reminder (30 min) | Time Rules | Always on | — |
| Maximum extensions (2) | Time Rules | On | No limit |
| Automatic expiry | Time Rules | On | Permits stay open past their end |
| Vendor photos at completion | Field Configuration | On | Signature instead (Helix guide) |
| Vendor photos mandatory | Field Configuration | **Off** | Photos optional (on = vendor and ID card photos required) |
| Proof photos on checklist items | Field Configuration | On | No camera button on checklist items |
| Proof photo mandatory for critical items | Field Configuration | **Off** | Proof photos optional (on = every critical item needs one) |
| Helpdesk tickets from checklists | Field Configuration (items: Setup › Checklists) | On | The Raise Helpdesk Ticket button and the Helpdesk tags are hidden |
| Scan QR on Create | Field Configuration | On | Create opens the form directly |
| Safety & Performance analytics | Field Configuration | On | Insights shows only the tiles, the two charts and the expiring list |
| PO Reference field / EHS Details | Field Configuration | On | Field hidden |
| Reject, Send Back, Suspend/Resume, Reopen | Field Configuration | On | Action not offered |
| Fire watch on closure | Field Configuration | On | Hot Work closes without fire watch details |

Changes to lists, checklists and mappings apply to **new** permits, because each permit keeps a copy of its checklists, limits and people. Time rules and switches apply **immediately**.

Suggested order for a new site: Locations → Equipment → Vendors → Employees → Checklists → Nature of Work → Approval Mapping.

---

## Lifecycle

Main path: Requested → Approved → Prepared → Issued → Validated → Work In Progress → Pending Review → Closed.
Side statuses: Rejected, Cancelled, Suspended, Expired.

| From | Action | By | To |
|---|---|---|---|
| Requested | Approve / Reject / Send Back | Approver | Approved / Rejected / Requested (sent back) |
| Requested (sent back) | Edit & Resubmit | Requester | Requested |
| Approved | Prepare Checklist | Requester | Prepared |
| Prepared | Issue Permit / Send Back | Issuer | Issued / Approved |
| Issued | Validate / Send Back | Validator | Validated / Prepared |
| Validated | Start Work | Requester | Work In Progress |
| Work In Progress | Perform Work Checklist | Requester | Pending Review |
| Pending Review | Review & Close / Reopen | Reviewer | Closed / Work In Progress |
| Issued, Validated, Work In Progress | Suspend | Issuer | Suspended |
| Suspended | Resume (readiness re-checked) | Issuer | previous status |
| Requested … Validated | Cancel | Requester | Cancelled |
| Approved … Work In Progress | Request Extension (reason required) | Requester | same status; request waits |
| Approved … Work In Progress, request waiting | Withdraw Extension Request | Requester | same status; request removed |
| Approved … Work In Progress, request waiting | Approve Extension / Reject Extension (reason required) | Issuer (or approver, per Setup) | same status; window changes on approval |
| Approved … Work In Progress | Extend (only when Extension approval is off) | Requester | same status |
| Not started, past planned end | (system) | — | Expired |

Rules enforced in one place (`src/store/lifecycle.ts`):
- Only the authorised person can act. The Actions menu shows nothing else, and the state machine rejects anything else.
- Reasons are mandatory for reject, cancel, suspend, reopen, every send-back, Request Extension and Reject Extension.
- A critical checklist item answered **No** blocks submission.
- **Raise Helpdesk Ticket** creates at most one ticket per checklist (readiness, work) on a permit, listing the facility items (ticked *Helpdesk* in Setup › Checklists) answered No. It is recorded on the permit (Overview › Helpdesk Tickets, the checklist tabs, the print-out) and in the status log as "Helpdesk ticket raised", or "Helpdesk ticket updated" when items are added, without changing the status (`src/store/helpdesk.ts`). Tickets are numbered HD-10421, HD-10422… across the site. In this demo the Helpdesk module itself is simulated, so tickets stay *Open*.
- Proof photos (up to 3 per checklist item) are optional unless *Proof photo mandatory for critical items* is on; then every answered critical item needs at least one, on the readiness checklist, the resume re-check and the work checklist. The status log records how many proof photos were attached, and they appear on the checklist tabs and the printed permit.
- The work checklist needs the vendor person's name and ID type. The vendor photo and ID card photo are also needed when *Vendor photos mandatory* is on (off by default). If vendor photos are switched off, a signature is needed instead. When photos were taken, closing needs the reviewer's "checked" confirmation. Actual start and end times are recorded.
- Resuming a suspended permit requires answering the readiness checklist again.
- Validation is only allowed inside the validation window (if switched on).
- Extensions (if approval is on) change the planned window only when the issuer or approver approves. The rules are checked again at approval, and a request whose time has passed can only be rejected.
- **Site work hours** (if switched on): planned start and end of a new or edited permit, and of every extension, must fall inside the hours on the same day. Start Work is blocked outside the hours. Permits still open when the hours end trigger one alert per day (`src/store/workHours.ts`).
- **Work in progress is never expired automatically.** Only permits whose work has not started can expire (Requested … Validated, or suspended before work started). Overdue work in progress is flagged **Overdue**. The expiry check runs on load and every minute.
- The status log is append-only. Nothing in the app edits or deletes it.

---

## Documented vs proposed functionality

The same list, with live on/off states, is in **About this demo** in the user menu.

**Documented in the Helix Sense Work Permit guide**
- Workflow: Requested → Approve → Prepare readiness checklist (on behalf of vendor) → Issue Permit → Validate → Perform Work Checklist → Closed.
- "Start the work order?" confirmation; work checklist with signature and spare parts. The signature returns when *Vendor photos at completion* is switched off.
- Extend (Current Date / Future Date, Type of Request, new planned start/end); Cancel, Review and Print PDF in the actions menu.
- Create form fields (description, requestor, equipment/space, work location, type of request, type of work, nature of work, planned times, checklist, vendor, attachments) and the "created successfully" pop-up.
- Detail header blocks and tabs: Overview, Preparedness Checklist, Work Checklist, Spare Parts, Attachments, Status Logs.
- Insights tiles and charts (By Nature of Work, By Vendor, Last 30 Days).
- Emails to the authoriser and reviewer (simulated here).

**Proposed additions** (not in the guide; ⚙︎ marks ones that can be switched off in *Setup › Field Configuration* or *Time Rules*)
- Role-based demo profiles; Approval Mapping per Nature of Work.
- Employee directory with Admin / Normal access; admin-only Setup.
- "Pending Review" status name. The guide shows a Review action but not the status name.
- Reject ⚙︎, Send Back ⚙︎, Suspend/Resume ⚙︎, Reopen ⚙︎.
- Critical items block submission (always on); readiness re-checked on Resume.
- Fire watch on Hot Work closure ⚙︎.
- Vendor verification photos at completion (vendor, ID card, others) checked by the reviewer at closure ⚙︎; replaces the documented signature while on.
- Scan QR on Create (demo; fills equipment, location and vendor name) ⚙︎.
- Request Extension with approval by the issuer or approver ⚙︎; site work hours with an after-hours alert list ⚙︎; validation window ⚙︎; maximum extensions ⚙︎; automatic expiry ⚙︎; expiry reminders.
- Permit Title (short name) alongside the Description; maximum length per Nature of Work; PO Reference ⚙︎ and EHS ⚙︎ fields.
- Text, number and photo checklist answers.
- Filters, saved filters, CSV reports.
- Approvals bell, My Work Area, notification list.
- My Insights (per-person activity).
- Proof photos on checklist items ⚙︎, optionally mandatory for critical items ⚙︎.
- Raise Helpdesk Ticket button when facility checklist items are answered No, one ticket per checklist ⚙︎ (simulated Helpdesk).
- Safety & Performance analytics on Insights ⚙︎: KPIs, time in each stage, raised vs closed, exceptions, live work by area, vendor scorecard.
- Permit page tabs and Overview fields shown only once they have content.
- Interface scaling for different screen sizes.
- Excel download, template and upload on every Setup screen.
- Setup screens for every list, with plain-language help. The guide shows a Configuration tab but not its contents.

---

## Architecture

```
src/
  types.ts                 domain types
  store/
    lifecycle.ts           the state machine (pure): transitions, authorisation, guards, checklist checks, audit log, expiry
    permitDraft.ts         create/edit validation and permit building (pure)
    workHours.ts           site work hours: window checks, Start Work block, after-hours alert recipients (pure)
    useStore.ts            central zustand store (persisted), actions, reminders, migrations
    access.ts              Admin / Normal access and role labels from employees + Approval Mapping
    setupRules.ts          Setup validation and safety rules (pure)
    settingRows.ts         the rows of Time Rules and Field Configuration
    setupSheets.ts         Excel files for every Setup screen: columns, rows, and turning an upload into checked changes (pure)
    filters.ts             list filtering and URL sync (pure)
    reports.ts             CSV report builders (pure)
    insights.ts            Site Overview and My Insights calculations (pure)
    helpdesk.ts            Helpdesk tickets from facility checklist items: numbering, one ticket per checklist, status log entry (pure)
    analytics.ts           Safety & Performance: KPIs, stage times, trend, exceptions, live areas, vendor scorecard (pure)
    lookups.ts             list lookups for the UI
  data/
    profiles.ts            the four demo profiles
    seed.ts                lists, employees, settings and the 15 sample permits
    featureCatalog.ts      documented vs proposed feature list (About this demo)
    qrTags.ts              demo equipment QR stickers (code → equipment + maintenance vendor) and how a scan fills the form
  lib/                     time (IST, dd-mm-yyyy HH:mm), demo clock, useNow, IndexedDB files (+ tracker), CSV, excel (reads and writes the Setup .xlsx files), ids, status colours, samplePhotos (illustrated vendor / ID card / site samples for the sample data and "Use sample photo")
  components/
    layout/                top bar, side rail, drawer, approvals bell, profile menu, about modal, nav lists
    ui/                    button, card, table, pagination, tabs, fields, date-time input, file input, modal, confirm and success pop-ups, toast, signature pad
    permit/                list table, filter card, photo capture/thumbnail and checklist proof photos (Photo), VendorVerification (editor + view), spare parts editor, QrScan (Create chooser + simulated scanner), HelpdeskTicket (Raise Helpdesk Ticket strip, pop-up, tag and label)
    insights/              Analytics (Safety & Performance section on Insights)
  pages/
    Home, WorkPermitList, PermitForm (create + edit), Insights, MyWorkArea, PrintPermit
    PermitDetail/          index (header, notices), ActionsMenu, actionMeta, useRunAction,
                           tabs/ (overview, checklist, spare parts, attachments, status logs),
                           modals/ (confirm/reason, readiness, work checklist, extend / request extension, extension decision, close)
    Setup/                 index (tab bar, access check), common (filter bar, summary table, help note, form pop-up), ExcelTools (download / upload links and upload preview),
                           EmployeesTab, ApprovalMappingTab, PermitTypeTab (Nature of Work), ChecklistMasterTab,
                           TypeOfWorkTab, PlacesTabs (Locations, Equipment, Vendors), SettingsTabs (Time Rules, Field Configuration), WorkHoursModal
```

**Storage**
- **localStorage** key `socampus-wp-store`, version 12. It holds the demo state: lists and employees, settings, permits, notifications, reminder history, the current profile and saved filters. Older saved data is upgraded automatically and all permits are kept: version 1 gains the employee directory, versions 1–2 gain permit titles (the old description becomes the title), versions 1–3 gain the site work hours rule (07:00–21:00, switched on), versions 1–4 gain extension approval (on, decided by the issuer), versions 1–5 gain the Scan QR switch (on), versions 1–6 gain vendor photos at completion (on; older submitted permits keep their signature), versions 1–7 gain "Vendor photos mandatory" (off), versions 1–8 gain the Safety & Performance analytics switch (on), versions 1–9 gain checklist proof photos (on; mandatory for critical items off), versions 1–10 gain Helpdesk tickets (on; the sample facility items in existing checklists and permits are marked automatically), and version 11's one-ticket-per-question tickets are merged into one per checklist.
- **Several tabs or windows:** tabs of the same browser share this data and update each other at once, so you can demo with one window per role. Each open tab keeps its own profile until it is refreshed; after a refresh it uses the profile that was last active.
- **IndexedDB** database `socampus-work-permit`, store `files`. It holds attachments, checklist photos, vendor verification photos and signatures as data URLs. This keeps large files out of the localStorage quota.

**Screen sizes:** all sizes are in `rem`, so the whole interface scales from one base text size set per screen width in `src/index.css`:

| Screen width | Base size | Scale |
|---|---|---|
| ≥ 1800 px | 15 px | 94% |
| 1536–1799 px | 14 px | 88% |
| 1280–1535 px (typical 13–14" laptops) | 13 px | 81% |
| 768–1279 px | 12 px | 75% |
| phones under 768 px | 14 px | 88% |

The top bar height (`--spacing-header`, 4.5 rem) and the side rail width (`--spacing-rail`, 4.25 rem) are set once in `src/index.css`. They are shared by the top bar, side rail, menu panel, page padding and notifications, and were tuned to match the real SoCampus header. Multi-column layouts (Home cards, the permit header and Overview cards, the filter grid and the Insights charts) switch on from 1024 px.

On phones, form fields use 16 px text so iPhones don't zoom the page when a field is tapped. Printing always uses 16 px. Checked at 1920×1080, 1536×864, 1440×900, 1280×720, 1024×768, 768×1024 and 390×844: no sideways page scroll, the top bar fits and pop-ups fit. At 1280 px and below the permit list shows every column without scrolling.

**Performance:** Insights (charts), Setup and the print page load on demand. The Excel library (about 250 kB compressed) loads only when an Excel link in Setup is used.

**Stack:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4, React Router 8, Zustand 5, Recharts 3, ExcelJS 4, signature_pad, idb-keyval, date-fns 4 (+ @date-fns/tz, Asia/Kolkata), lucide-react.

---

## Build history

| Phase | Scope | Status |
|---|---|---|
| 1 | Shell and theme | Done |
| 2 | Store, sample data, profile switcher, reset | Done |
| 3 | List with filters, pagination, CSV | Done |
| 4 | Create and detail pages, lifecycle actions, status log | Done |
| 5 | Checklist modals, signature, photos, spare parts | Done |
| 6 | Insights and Setup | Done |
| 7 | Approvals, My Work Area, notifications, expiry, Print PDF, polish | Done |

Later additions:
- Requestee "Other" contact details.
- Permit Title alongside Description.
- Date + time picker.
- Success pop-ups and top-centre notifications.
- My Insights.
- One consistent "waiting" count.
- Employee directory with Admin/Normal access.
- Setup screens for Locations, Equipment and Vendors, with plain-language help.
- Single Setup menu item and one Setup tab bar.
- Vercel hosting (`vercel.json` rewrites, caching and security headers; Node 22).
- Clicking anywhere in a date field opens the calendar.
- Permit page tabs and Overview fields appear only once they have content.
- All four demo profiles Admin by default.
- Interface scales to the screen (rem sizing; checked from phone to large monitor).
- Site work hours (Setup › Time Rules), with the alert list for work not closed in time.
- Request Extension with approve / reject / withdraw, limited to the site work hours.
- Create Work Permit chooser: Enter manually or Scan QR (demo), filling equipment, location and vendor.
- Vendor photo and ID card photos (plus other photos) instead of the signature, checked by the reviewer at closure.
- Safety & Performance analytics on Insights.
- Proof photos on readiness and work checklist items.
- Raise Helpdesk Ticket button on checklists: one ticket per checklist, never automatic.
- Excel on every Setup screen: Download Data, Download Template, Upload Excel with a preview.
