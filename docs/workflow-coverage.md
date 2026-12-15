# Hallbridge workflow coverage

This review compares the supplied Hallbridge Education CRM scope and clickable demo with the employee and agency workflows. Use the sample workspace for practice. Use individual live accounts for operational data.

| Workflow | Where to find it | Verification |
| --- | --- | --- |
| Direct enquiry to submission | Direct enquiries → convert → student dashboard → Documents → submit. The lead keeps its source and counsellor. A converted draft counts as a converted lead when submitted. | Workflow tests cover conversion, history and evidence. |
| Agency intake and document queries | Applications → New application. Save a programme/intake draft, complete its checklist and submit. Overview surfaces outstanding replacement requests. | Browser and Firebase tests cover drafts, versions, submissions, blocked membership and agency isolation. |
| Assessment, offer and interview | Student dashboard → Actions and Documents. Record assessment, signed or revised offer, mock, formal PCI and retest. Step previews identify the next handover and independent review where configured. | Workflow and mobile journey tests cover transitions, entry review and note threads. |
| Payment, CAS, visa, travel and enrolment | The dashboard prompts for verified payment, final qualification evidence, visa checklist, GWF reference, decisions and enrolment. History includes adverse outcomes and prior attempts. | Workflow tests and visa checklist browser test. |
| Agent notices and communications | Overview → Partner noticeboard. Post an individual or all-agency portal notice. The recipient can mark it read or reply. Communications supports intake correspondence, category templates, recipient selection and delivery review. | Portal role-boundary, read and reply tests. SMTP uses the live mailbox. WhatsApp delivery integration is deferred. |
| Work allocation and operations | Work queue, Overview and student dashboards expose due tasks, owners, document requests and linked records. | Browser and workflow tests exercise task creation, handover and queue operations. |
| YSJ and management reports | Reports → select cohort, breakdown and chart measure. Employees with application access can open cohort records. Export permission enables CSV and print/PDF. YSJ includes intake/campus, course/level and monthly route tables. | Report reconciliation, scheduled report rendering and mobile chart tests. |
| Permissions | Roles & access → Roles → New role. Choose Hallbridge or a partner. For a partner, select **Also create this role in Hallbridge** to create independent roles in both places. A partner administrator operates within their own agency ceiling. | Role creation, invitation, permission ceiling, suspension and tenant-isolation tests. |
| HR and employee self-service | People & HR includes employee records, attendance, payroll, appraisals, bonuses, warnings, documents and onboarding/exit. | Workflow tests cover payroll, review, privacy and lifecycle rules. Payroll inputs and final figures require payroll approval. |
| Private files, retention and recovery | Live attachments use Firebase Storage. Firestore stores references and version history. Time-limited downloads check access. Settings includes retention review and holds. | Live synthetic file round-trip, emulator tests and isolated Firestore/Storage recovery with checksum verification. |

## Local operating decisions

Sign-in uses verified email and password as requested by Hallbridge. The earlier scope specified privileged MFA. WhatsApp messages can be prepared and queued until the provider is connected. Staff record the YSJ submission reference manually. Hallbridge supplies approved programme details, signatories, report recipients, stage controls and retention decisions. A production restore and live YSJ or payroll sign-off are separate from the automated checks.

Navigation hints run in the browser using idle time and repeated visits. Select the book icon in the top bar to review the role guide or turn hints off. Guide destinations use the employee's effective permissions. Sample-workspace files stay in the browser.
