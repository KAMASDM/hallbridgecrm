# Hallbridge Education CRM

A React admissions and people-operations workspace for Hallbridge Education’s York St John University recruitment in India. The Firebase project is `hallbridgecrm`. Firestore, private evidence storage and the application functions run in Mumbai (`asia-south1`).

## Open the workspace

- [Live sign-in](https://hallbridgecrm.web.app/?workspace=live) uses verified email accounts and workspace invitations. The initial administrator is `hallbridgedevelopment@gmail.com`. Select **Activate invitation**, create a password, and verify the address. Use your email and password for subsequent sign-ins.
- [Sample workspace](https://hallbridgecrm.web.app/?workspace=sample) opens fictional records. Open Account → Sample role to try any of the eight built-in roles and its visual guide. Sample edits and uploads stay in this browser. Use **Open live sign-in** to switch accounts.
- **Roles & access → Team members** creates membership invitations. New invitations are emailed through the CRM mailbox. The recipient must verify the invited address. New employees receive a second branded email with a Firebase verification link through Hallbridge SMTP. Password resets use Firebase Authentication’s account email.

## Start locally

Use Node 24.12+ for frontend development, Firebase CLI 15 and Java 21+ for the emulators. Cloud Functions uses Node 22.

```sh
npm ci
npm ci --prefix functions
npm run dev
```

The root `.env` contains Firebase web configuration. A fresh checkout can copy `.env.example` and fill the corresponding Firebase Web App values. Vite exposes `VITE_` variables to browsers. Provider passwords, private API tokens and service-account keys belong in server-side secret storage.

Local development opens the sample workspace by default. Start the backend and frontend against an isolated Firebase project with these commands in separate terminals.

```sh
firebase emulators:start --project demo-hallbridge --only auth,functions,firestore,storage
npm run dev:emulators
```

## Admissions and partner operations

| Workspace | Workflow |
| --- | --- |
| Direct enquiries | Capture source, contact permission, counsellor, course interest and follow-up. Convert the enquiry to a draft and retain its history, original counsellor, messages and student details. Close an enquiry with a reason. |
| Applications | Direct and agency routes share the assessment hub. Every case has an application reference and a reusable student ID. Cross-agency potential matches go to an internal duplicate-review queue. Programme selection uses valid catalogue entries. |
| Evidence and assessment | Save and resume drafts, upload versioned evidence, review required items, accept an exception, request a replacement and record a decision. A replacement creates an agency follow-up and returns the case to review. |
| Offers and progression | Prepare a draft from an approved letter template, issue or revise a signed conditional offer, track conditions, schedule mock interviews and preserve formal PCI attempts and approved retests. Record payment and verification, CAS, GWF submission, visa outcome, travel and enrolment. |
| Work queue | Assign or claim work, reschedule deadlines, filter by owner, and identify overdue or stalled cases. Workflow events create follow-up tasks. A daily scheduled review identifies stalled cases. |
| Agencies | Review onboarding evidence, approve partners, invite individual staff, manage contact preferences, block or reinstate an agency and maintain its historical attribution. Agent administrators create roles and invite staff within their agency’s enabled permissions. |
| Reports | Export the recruitment funnel, agency conversion, adverse outcomes, YSJ, owners’ and agency relationship reports. Filters cover route, agency, location, intake and programme. Reports distinguish application counts, student headcounts, lead conversion and PCI or visa outcomes. The reporting endpoint computes aggregates for report-only users. Weekly and monthly schedules prepare individual report emails for approved recipients at the daily reporting review. |
| Administration | Manage role presets, custom roles, agency permission limits, programme combinations, required documents, offer templates and optional independent approval for controlled transitions. Review audit history, holds and disposal decisions. |

The book icon in the header opens the role guide. On a student dashboard, the current step links to the checklist or authorised action. Action drawers preview the following step. Reports include interactive charts and a print/PDF view. See [workflow coverage and operating decisions](docs/workflow-coverage.md) for the scope comparison.

## Applicant document catalogue

Open an application and select **Documents**. The catalogue contains 21 admissions and 14 visa evidence types for Hallbridge’s India-to-UK recruitment route. New applications use named categories from this catalogue. Historical uploads and existing case requirements remain accessible.

New drafts include the India school marksheets, passport, statement of purpose, CV, English language evidence and academic references. Postgraduate applications add undergraduate qualification evidence. A final-year applicant using an interim transcript must provide the completed degree transcript and certificate before CAS. Course-specific evidence is selected when creating the programme. Previous UK visas, academic translations, work references and prior postgraduate studies can be selected in the draft.

After a conditional offer, a progression officer can use **Set visa document requirements** to record the circumstances identified from the individual UKVI checklist. The case records who confirmed the selection. Before recording visa submission, an assessor must accept the passport and the selected evidence. The existing CAS record supplies the CAS reference. The **Documents** tab also links the offer, payment, CAS and visa outcome files recorded through the normal workflow.

The standard admissions list follows [York St John international admissions guidance](https://www.yorksj.ac.uk/international/how-to-apply/apply-direct/). Pending qualifications follow the [taught postgraduate guidance](https://www.yorksj.ac.uk/study/postgraduate/taught/apply-for-postgraduate-course/). The visa categories draw on [York St John CAS preparation](https://www.yorksj.ac.uk/international/international-offer-holders/preparing-for-cas/), [UK Student visa documents](https://www.gov.uk/student-visa/documents-you-must-provide) and [UKVI financial evidence guidance](https://www.gov.uk/guidance/financial-evidence-for-student-and-child-student-route-applicants).

## People operations

The HR area covers employee records, attendance and self check-in, manager reviews, weighted appraisal scores, effective-dated salary revisions, bonuses, warnings and acknowledgements, employee documents, onboarding and exit checklists, and final settlements. Completing an exit ends the linked member’s access.

Create individual payslips or prepare a monthly payroll run. Attendance pre-fills payable days. Review proration and enter PF, professional tax and TDS amounts before calculating drafts. Approve the payslip, print or save it as PDF, export approved or paid records for bank processing and record payment. The bank export is a file for the payroll operator. Tax deductions and settlement amounts require payroll approval.

## Communications

Eighteen CRM categories have HTML email templates and WhatsApp text. Preview them under **Communications → Templates**. Editable source copy and escaping are in `functions/lib/catalog.js`. The standalone HTML templates in `templates/email/` use `{{recipient_name}}`, `{{reference}}` and `{{message}}`. Regenerate them with `npm run templates`. Escape replacement values when integrating the standalone files.

Application milestones prepare drafts. Staff can confirm destinations, choose student or agency recipients, attach evidence, select channels and queue messages. Broadcasts generate individual recipient records. Agency staff can read shared notices and reply in the portal. Incoming messages can be logged and matched by contact. Ambiguous replies stay in the unmatched queue. Failed messages can be corrected and requeued.

Newly queued outgoing email is delivered through GoDaddy SMTP by the scheduled outbox worker (once per minute). The SMTP password lives in Secret Manager under `CRM_SMTP_PASSWORD`. After a mailbox password change, rotate the secret, redeploy `sendQueuedEmail` and `sendMemberVerification`, and update the Identity Platform custom SMTP password. The signed-in invitee requests verification for their own active membership. The verification function sends the Firebase action link directly through SMTP. Password resets use Firebase’s managed account email. A recorded SMTP acceptance sets the message to Sent. An ambiguous submission is marked Delivery unconfirmed for review. WhatsApp stays queued. Pending tasks due today or overdue generate a reminder at 09:00 Asia/Kolkata, once per task and assigned recipient per day. Unassigned tasks fall back to the application owner or a workspace administrator.

## Permissions, retention and recovery

Firebase client rules close direct access to Firestore and Storage. The callable API checks verified identity, active membership, current role grants, agency status and case scope. File downloads use two-minute bearer links that recheck membership and permission at download time. Business mutations, audit entries and retry receipts commit in one Firestore transaction.

The live database has a daily backup schedule with 14-day retention. The Mumbai evidence bucket has seven-day soft-delete protection. These are recovery windows. Active application records remain available throughout processing. An administrator must approve the case retention period in **Settings → Retention** before disposal becomes available. The configurable minimum is two years from final closure. A hold blocks disposal. An approved disposal anonymises the record, removes linked content and schedules unreferenced evidence for removal.

An isolated recovery drill exports Firestore and Storage together, starts fresh emulators, restores both and checks the recovered evidence against its recorded checksum. A managed production restore is a separate operation. Restore a selected Firestore backup to a fresh database, verify reference counts and audit history, and reconcile evidence objects before any cutover. Live user activation and real-case acceptance should be completed by Hallbridge.

## Verification and deployment

```sh
npm test
npm run build
npm run test:firebase
npm run test:recovery
```

With the development server open, run `npm run test:browser` and `node tests/responsive.mjs`. The responsive check covers all ten workspaces at 360, 768 and 1440 pixels. It exercises a desktop browser and a 390-pixel mobile viewport. Set `TEST_URL` to test an alternate build or hosting URL. Chrome is used by default.

Deploy the compiled web app and Firebase services with the approved project login.

```sh
npm run build
firebase deploy --project hallbridgecrm --only hosting,functions,firestore:rules,storage
```

The production catalogue starts empty. Enter the YSJ-approved programme/intake combinations, document requirements, signatories, offer wording and stage controls before real applications are submitted. University submission can be recorded by external reference and date. A direct YSJ systems integration requires an agreed interface.

### Automatic Hosting releases

Pushes to `main` run the GitHub Actions Hosting workflow. It runs the tests, builds with the site's public Firebase web configuration, and deploys `dist` to the live site. The workflow authenticates through Google Workload Identity Federation. Functions and Firebase rules use the separate deployment commands above.

The sign-in photograph is by [Pixabay on Pexels](https://www.pexels.com/photo/people-throwing-graduation-caps-267885/).

## Agency chat

Open **Relationships → Agency chat**, or **More → Agency chat** on mobile. Active agency staff share one room with colleagues at their agency. Staff can send text or attach one file of up to 8 MB per message. Image previews support PNG, JPEG, GIF and WebP. The Hallbridge Administrator can select any agency room and read its messages and attachments. Rooms refresh while open and support loading earlier messages. Live attachments are stored in private Firebase Storage and retrieved through an authenticated workspace request.

Use the **Conversation** selector to switch between General agency chat and a student application. The student dashboard’s **Application chat** tab opens the same conversation. Under **Application forms**, agency staff can fill in a permitted form or post it for a colleague. Draft edits and submission follow the application’s current stage. The upload form saves a version on the student checklist and posts a reference in chat. **Share existing document** links a specific checklist or correspondence version without another upload. Tags and pins belong to the document message in that conversation. Downloads and pinned application files respect current evidence and offer-letter permissions.
