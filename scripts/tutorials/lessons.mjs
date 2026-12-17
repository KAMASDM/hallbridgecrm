// Each beat is performed in a fresh, synthetic sample workspace for its lesson.
import { readFile } from 'node:fs/promises'
import Papa from 'papaparse'
const day = '2027-02-08'
const intake = 'Student journey',
  team = 'Team workspace',
  admin = 'Administration',
  people = 'People and payroll'
const lesson = (id, title, group, module, grants, route, steps, extra = {}) => ({
  id,
  title,
  group,
  scope: { module, grants, ...extra.scope },
  route,
  steps,
  setup: extra.setup,
  actor: extra.actor,
})
const button =
  (name) =>
  async ({ click }) =>
    click(name)
const tab =
  (name) =>
  async ({ tab }) =>
    tab(name)
const formButton =
  (name) =>
  async ({ click, dialog }) =>
    click(name, dialog())
const at =
  (stage) =>
  ({ student }) =>
    student(stage)
const action =
  (name) =>
  async ({ click }) => {
    await click('Actions')
    await click(name)
  }
const choose = async (field, label, value) => field(label).selectOption(value)
const fill = async (field, values) => {
  for (const [key, value] of Object.entries(values)) await field(key).fill(value)
}
export const lessons = [
  lesson(
    'orientation',
    'Find your work and open a student',
    intake,
    'home',
    [],
    'home',
    [
      [
        'Start on Overview. Use the intake filter to focus the dashboard on a particular recruitment period.',
        async ({ p }) => {
          const select = p.locator('main select').first()
          await select.selectOption({ index: 1 })
        },
      ],
      [
        'Open workspace search. Enter a name or reference to find records available to your role.',
        async ({ p }) => {
          await p.keyboard.press('Control+k')
          await p
            .getByRole('combobox', { name: 'Search names, references and courses' })
            .fill('Aanya Patel')
        },
      ],
      [
        'Select an application result to open the student dashboard. The current stage and next action are shown together.',
        async ({ p }) => p.getByRole('option').filter({ hasText: 'Applications' }).first().click(),
      ],
    ],
    { scope: { grants: ['admissions'] } },
  ),
  lesson(
    'account',
    'Activate an invitation and sign in',
    team,
    'home',
    [],
    'home',
    [
      [
        'Use the invitation sent to your work email. On the access screen, choose Activate invitation.',
        button('Activate invitation'),
      ],
      [
        'Enter the invited address and choose a password. After submitting, open the verification email and follow its link. Here we stop before submitting the practice address.',
        async ({ p }) =>
          p.getByLabel('Email address', { exact: true }).fill('adviser@example.test'),
      ],
      [
        'Choose Sign in once verified. If you forget your password, open Reset password and enter the same work address.',
        async ({ click }) => {
          await click('Sign in')
          await click('Reset password')
        },
      ],
    ],
    {
      setup: async ({ p, base }) => {
        await p.goto(base + '?workspace=live')
        await p.getByLabel('Email address', { exact: true }).waitFor()
      },
    },
  ),
  lesson(
    'enquiry',
    'Capture an enquiry and record registration',
    intake,
    'leads',
    ['leads'],
    'leads',
    [
      [
        'Choose New enquiry. Enter the student’s contact details and location so the adviser can follow up.',
        async ({ click, field }) => {
          await click('New enquiry')
          await fill(field, {
            'Student name': 'Tara Raman',
            'Phone with country code': '+919000000321',
            'Email address': 'tara@example.test',
            'State or union territory': 'Maharashtra',
            City: 'Pune',
          })
        },
      ],
      [
        'Continue to study plans and record the programme of interest. Use the final step to set the next action, date and adviser.',
        async ({ click, field }) => {
          await click('Continue to study plans')
          await field('Course interest').fill('Business management')
          await click('Continue to follow-up')
          await field('Next action').fill('Discuss registration and intake')
        },
      ],
      [
        'Create the enquiry. Open Update enquiry after speaking with the student. Choose Applied once registration is confirmed and record why the status changed.',
        async ({ click, field, dialog }) => {
          await click('Create enquiry', dialog())
          await click('Update enquiry')
          await choose(field, 'Enquiry stage', 'Applied')
          await field('Notes or closure reason').fill(
            'Student confirmed registration for the university intake.',
          )
        },
      ],
      [
        'Save the update. Start application now appears on the enquiry. You can also select this student in the application form.',
        async ({ click, dialog, button }) => {
          await click('Save changes', dialog())
          await button('Start application').scrollIntoViewIfNeeded()
        },
      ],
    ],
  ),
  lesson(
    'applications',
    'Create university applications from an applied enquiry',
    intake,
    'cases',
    ['intake'],
    'cases',
    [
      [
        'Choose New application. The picker shows registered enquiries marked Applied. Select Sameer Shah for this example.',
        async ({ click, field }) => {
          await click('New application')
          await field('Applied enquiry').selectOption('applied-sample')
        },
      ],
      [
        'Select each university programme and intake the student wants. One registration can produce several applications, each with its own decision.',
        async ({ dialog }) => {
          await dialog().getByRole('checkbox').nth(0).check()
          await dialog().getByRole('checkbox').nth(1).check()
        },
      ],
      [
        'Continue to documents. Filing starts on the student dashboard. Share common evidence across the student’s programmes and keep a separate statement of purpose for each.',
        async ({ click, p }) => {
          await click('Continue to documents')
          await p.locator('.desk-drop').waitFor()
        },
      ],
    ],
  ),
  lesson(
    'documents',
    'File a batch and review the evidence',
    intake,
    'cases',
    ['upload'],
    'cases',
    [
      [
        'Open Documents on a draft application. Choose several files together or drop them onto the intake area.',
        button('Documents'),
      ],
      [
        'Review the suggested categories before filing. Here a passport and a statement of purpose are recognised from their filenames. Correct any uncertain match using the category menu.',
        async ({ p, upload }) => {
          await p
            .locator('.desk-drop input[type=file],input[type=file][multiple]')
            .first()
            .setInputFiles([upload('Passport.txt'), upload('Statement of purpose.txt')])
          await p.getByLabel('Category for Passport.txt').waitFor()
        },
      ],
      [
        'File the two documents and check the processing result. Open a checklist item to see its versions. Complete the required checklist before submitting the application.',
        async ({ click, p }) => {
          await click('File 2 documents')
          await p.getByText('2 processed', { exact: true }).waitFor()
          await p
            .getByRole('button', { name: /Version 1 · Passport.txt/ })
            .first()
            .scrollIntoViewIfNeeded()
        },
      ],
    ],
    { setup: at('Draft') },
  ),
  lesson(
    'submission',
    'Submit a completed application',
    intake,
    'cases',
    ['intake', 'upload'],
    'cases',
    [
      [
        'This practice draft has its required evidence attached. In Documents, check the version beside each required item before submitting.',
        button('Documents'),
      ],
      [
        'Open Actions and select Submit application. Check the student and programme before confirming the submission.',
        action('Submit application'),
      ],
      [
        'Confirm submission. The stage changes to Submitted and the next handover goes to admissions. Use History to verify when the application was submitted.',
        async ({ click, dialog }) => {
          await click('Submit application', dialog())
          await click('History')
        },
      ],
    ],
    {
      setup: async ({ p, student }) => {
        // Prepare this example with the same synthetic files used by the other seeded applications.
        await p.evaluate(() => {
          const k = 'hallbridge.sample.v1',
            d = JSON.parse(localStorage.getItem(k))
          const c = d.cases.find((r) => r.stage === 'Draft')
          for (const label of c.required) {
            const source = d.cases.find((r) => r.docs[label]?.versions.length)
            c.docs[label] = { status: 'Uploaded', versions: [source.docs[label].versions[0]] }
          }
          localStorage.setItem(k, JSON.stringify(d))
        })
        await student('Draft')
      },
    },
  ),
  lesson(
    'assessment',
    'Assess a submission and hand it to a colleague',
    intake,
    'cases',
    ['assess'],
    'cases',
    [
      [
        'Filter Applications to Submitted, then open the stage board. The action menu on each card lists the next permitted transitions.',
        async ({ p, click }) => {
          await p.getByLabel('Filter records').selectOption('Submitted')
          await click('Stage board')
        },
      ],
      [
        'Choose Begin assessment. Record the assessment notes and add a handover note for the next colleague.',
        async ({ p, field }) => {
          await p.locator('.journeycol article select').first().selectOption('assess')
          await fill(field, {
            'Assessment notes': 'Academic transcript received for review.',
            'Internal handover note': 'Check final grades before the university decision.',
          })
        },
      ],
      [
        'Confirm the assessment and switch the filter to Assessment. Open the student, then Internal notes to read the handover or reply to its thread.',
        async ({ click, p, dialog }) => {
          await click('Begin assessment', dialog())
          await p.getByLabel('Filter records').selectOption('Assessment')
          await p.locator('.journeycol article .rowbtn').first().click()
          await click('Internal notes')
        },
      ],
    ],
  ),
  lesson(
    'decision',
    'Record a decision and attach the offer letter',
    intake,
    'cases',
    ['assess', 'offer'],
    'cases',
    [
      [
        'Open a submitted application. From Actions, choose Record university acceptance. For an unsuccessful decision, use Reject application and record the reason instead.',
        action('Record university acceptance'),
      ],
      [
        'Enter the university decision date and confirm. Acceptance makes the offer-letter upload available.',
        async ({ field, click, dialog }) => {
          await field('University decision date').fill(day)
          await click('Record university acceptance', dialog())
        },
      ],
      [
        'Open Upload university offer letter. Attach the letter, record the issue date, and enter any outstanding conditions.',
        async ({ click, field, upload }) => {
          await click('Upload university offer letter')
          await field('University offer letter').setInputFiles(upload('Practice offer letter.txt'))
          await field('Letter date').fill(day)
          await field('Offer conditions').fill('Provide final transcript.')
        },
      ],
      [
        'Save the letter. The application enters Conditional offer when conditions are recorded. Conversion can now book the first mock interview.',
        async ({ click, dialog }) => {
          await click('Upload university offer letter', dialog())
          await click('Overview')
        },
      ],
    ],
    { setup: at('Submitted') },
  ),
  lesson(
    'interviews',
    'Book mock interviews and record the formal result',
    intake,
    'cases',
    ['progress'],
    'cases',
    [
      [
        'From a conditional offer, select Book Mock PCI 1. Set the appointment, time zone and interview owner, then confirm the booking.',
        async ({ click, field, dialog }) => {
          await click('Actions')
          await click('Book Mock PCI 1')
          await field('Appointment').fill('2027-02-08T10:00')
          await field('Time zone').fill('Asia/Kolkata')
          await field('Interview owner').selectOption('anika@example.test')
          await click('Book Mock PCI 1', dialog())
        },
      ],
      [
        'Open Interviews for the practice questions. Round one covers study plans and course fit. Use the questions as prompts and record the student’s own answers.',
        async ({ click, p }) => {
          await click('Interviews')
          const q = p.locator('.mock-questions').first()
          if ((await q.getAttribute('open')) === null) await q.locator('summary').click()
          await q.scrollIntoViewIfNeeded()
        },
      ],
      [
        'Complete the first mock with feedback and book the second. Round two covers finances and practical plans. Completing round two opens formal interview booking.',
        async ({ click, field, dialog }) => {
          await click('Actions')
          await click('Complete Mock PCI 1 and book Mock PCI 2')
          await fill(field, {
            'Mock PCI 1 feedback':
              'Explained course choice. Revisit the funding plan in round two.',
            'Interview date and time': '2027-02-10T11:00',
            'Time zone': 'Asia/Kolkata',
          })
          await field('Interview owner').selectOption('anika@example.test')
          await click('Complete Mock PCI 1 and book Mock PCI 2', dialog())
        },
      ],
      [
        'After round two, record the feedback and next appointment. Choose the formal interview owner before confirming the booking.',
        async ({ click, field, dialog }) => {
          await click('Complete Mock PCI 2 and book formal PCI')
          await fill(field, {
            'Mock PCI 2 feedback': 'Funding plan reviewed. Ready for formal interview.',
            'Interview date and time': '2027-02-12T11:00',
            'Time zone': 'Asia/Kolkata',
          })
          await field('Interview owner').selectOption('anika@example.test')
          await click('Complete Mock PCI 2 and book formal PCI', dialog())
        },
      ],
      [
        'On a case at Formal PCI, enter the university result and notes. A pass moves the case to deposit due. Use the resit booking when a further attempt is offered.',
        async ({ click, field, dialog }) => {
          await click('Record formal PCI')
          await field('Formal PCI result').selectOption('Passed')
          await fill(field, {
            'Decision notes': 'University confirmed the interview result.',
            'Decision date': '2027-02-12',
          })
          await click('Record formal PCI', dialog())
        },
      ],
    ],
    { setup: at('Conditional offer') },
  ),
  lesson(
    'finance',
    'Verify the deposit and clear pre-CAS evidence',
    intake,
    'cases',
    ['progress'],
    'cases',
    [
      [
        'Open Record payment on a Deposit due case. Enter each receipt separately with its amount, currency, date, reference and verification status.',
        action('Record payment'),
      ],
      [
        'A verified payment counts towards the deposit threshold. Attach the receipt and save the payment before confirming that half of tuition has been received.',
        async ({ field, upload, click, dialog }) => {
          await fill(field, {
            Amount: '6000',
            Currency: 'GBP',
            'Payment date': day,
            'Payment reference': 'TRAINING-6000',
          })
          await field('Verification').selectOption('Verified')
          await field('Payment receipt').setInputFiles(upload('Training receipt.txt'))
          await click('Record payment', dialog())
          await click('Confirm 50% deposit received')
        },
      ],
      [
        'Confirm the tuition figure to start the financial and TB review. The case requests the pre-CAS evidence needed by compliance.',
        async ({ field, click, dialog }) => {
          await field('Confirmed tuition fee (GBP)').fill('12000')
          await click('Confirm 50% deposit received', dialog())
          await click('Documents')
        },
      ],
      [
        'On a cleared example, open Record CAS. Enter the reference, issue date and letter. Verify the deposit, offer conditions and accepted evidence before issuing CAS.',
        async ({ student, click, field, upload, dialog }) => {
          await student('Financial and TB documents', 'Requirements met')
          await click('Actions')
          await click('Record CAS')
          await field('CAS reference').fill('DEMO-CAS-270')
          await field('Issue date').fill(day)
          await dialog().locator('input[type=file]').setInputFiles(upload('Practice CAS.txt'))
          await click('Record CAS', dialog())
        },
      ],
    ],
    { setup: at('Deposit due') },
  ),
  lesson(
    'visa',
    'Review visa requirements and record the outcome',
    intake,
    'cases',
    ['progress'],
    'cases',
    [
      [
        'On a CAS issued application, open Set visa document requirements. Select the circumstances that apply and confirm the checklist review.',
        async ({ click, p, field }) => {
          await click('Actions')
          await click('Set visa document requirements')
          await p.getByLabel('Using funds held by a parent or legal guardian').check()
          await field('Review confirmation').selectOption({ index: 1 })
        },
      ],
      [
        'Save and open Documents to see the individual visa requirements. After the required evidence is accepted, record the submission date and GWF reference in Actions.',
        async ({ click, dialog, p }) => {
          await click('Set visa document requirements', dialog())
          await click('Documents')
          await p
            .locator('summary')
            .filter({ hasText: 'Visa requirements' })
            .first()
            .scrollIntoViewIfNeeded()
        },
      ],
      [
        'For a submitted visa, open Record visa outcome. Choose the actual decision, enter its date and explain the outcome. A grant makes travel available.',
        async ({ student, click, field, dialog }) => {
          await student('Visa submitted')
          await click('Actions')
          await click('Record visa outcome')
          await field('Outcome').selectOption('Granted')
          await fill(field, {
            'Outcome date': day,
            'Outcome details': 'Practice visa decision received.',
          })
          await click('Record visa outcome', dialog())
        },
      ],
    ],
    { setup: at('CAS issued') },
  ),
  lesson(
    'enrolment',
    'Record travel, arrival and enrolment',
    intake,
    'cases',
    ['progress'],
    'cases',
    [
      [
        'From Visa granted, open Update travel. Record the planned and actual travel dates as they become known.',
        async ({ click, field }) => {
          await click('Actions')
          await click('Update travel')
          await fill(field, { 'Planned travel': day, 'Actual travel': day })
        },
      ],
      [
        'Confirm the travel update. Use Record student milestone for individual arrival or right-to-study checks. Open Record enrolment when the university confirms attendance.',
        async ({ click, dialog }) => {
          await click('Update travel', dialog())
          await click('Record enrolment')
        },
      ],
      [
        'Select Enrolled, enter the confirmation date and its source, then save. If the student defers or does not enrol, choose that outcome instead. History preserves the journey.',
        async ({ field, click, dialog }) => {
          await field('Enrolment status').selectOption('Enrolled')
          await fill(field, {
            'Confirmation date': day,
            'Confirmation source': 'University registrar',
          })
          await click('Record enrolment', dialog())
          await click('History')
        },
      ],
    ],
    { setup: at('Visa granted') },
  ),
]
lessons.push(
  lesson(
    'student',
    'Use the student dashboard and handover history',
    intake,
    'cases',
    ['admissions'],
    'cases',
    [
      [
        'Click a student’s name to open their application. The overview shows the current stage, programme and next recommended action.',
        async ({ row }) => row(/Aanya Patel/),
      ],
      [
        'Open Stages to follow the application timeline. Each step belongs to this particular university application.',
        button('Stages'),
      ],
      [
        'Use History to review dated activity before handing over. Documents and Interviews have their own tabs so the next colleague can find the evidence and appointments.',
        button('History'),
      ],
    ],
  ),
  lesson(
    'estimate',
    'Review entry requirements and the admission estimate',
    intake,
    'cases',
    ['assess'],
    'cases',
    [
      [
        'On the student dashboard, open Admission estimate. Read the entry profile and the number of comparable decisions before interpreting the estimate.',
        button('Admission estimate'),
      ],
      [
        'Choose Review entry profile. Compare the student’s evidence with the programme’s published requirements and select the appropriate assessment.',
        async ({ click, field }) => {
          await click('Review entry profile')
          await field('Assessment against published entry requirements').selectOption(
            'Meets published requirements',
          )
        },
      ],
      [
        'Save the review. Use the estimate alongside the underlying evidence. The university makes the admissions decision.',
        async ({ click, dialog }) => click('Save changes', dialog()),
      ],
    ],
    { setup: at('Assessment'), scope: { audience: 'internal' } },
  ),
  lesson('tasks', 'Find overdue work and update a task', team, 'tasks', ['tasks'], 'tasks', [
    [
      'Open Work queue and choose Overdue. Use the due date, owner and application reference to decide which task to handle first.',
      async ({ p }) => p.getByLabel('Filter records').selectOption('Overdue'),
    ],
    [
      'Open a task and read its application reference and instructions. Workflow tasks can open the corresponding stage action for the responsible team.',
      async ({ row }) => row(),
    ],
    [
      'Close the task and switch to My work to see your own assignments. Check this list after each handover.',
      async ({ click, p }) => {
        await click('Close dialog')
        await p.getByLabel('Filter records').selectOption('My work')
      },
    ],
  ]),
  lesson(
    'communications',
    'Prepare a message and track delivery',
    team,
    'messages',
    ['messages'],
    'messages',
    [
      [
        'Open Templates in Communications. Review the message category, its wording and the action the recipient will be invited to take.',
        button('Templates'),
      ],
      [
        'Choose Compose message and select the application. Check the recipient, contact permissions and channel before queuing an email or WhatsApp message.',
        async ({ click, field }) => {
          await click('Compose message')
          await field('Application').selectOption({ index: 1 })
        },
      ],
      [
        'Queue the communication, then open Messages to review its status. Queued means it is waiting for delivery. This practice workspace does not send real messages.',
        async ({ click }) => {
          await click('Queue communication')
          await click('Messages')
        },
      ],
    ],
  ),
  lesson(
    'agency-chat',
    'Use agency chat and share application files',
    team,
    'chat',
    [],
    'chat',
    [
      [
        'Use the general room for internal agency messages. Write your message and press Send. Colleagues in the same agency share the conversation.',
        async ({ p, click }) => {
          await p
            .getByLabel('Message', { exact: true })
            .fill('Can someone review the application evidence?')
          await click('Send')
        },
      ],
      [
        'Choose a student application to start a case-specific conversation. Open Share existing document and select a stored version. Sharing references the file already on the application.',
        async ({ p, click }) => {
          await p.locator('.chatcontext select').selectOption({ index: 1 })
          await click('Share existing document')
          await p.getByLabel('Document version').selectOption({ index: 1 })
          await click('Share version')
        },
      ],
      [
        'Use Edit tags to label a shared file, or Pin document to keep it easy to find in this conversation.',
        async ({ p, click }) => {
          await click('Edit tags')
          await p.getByLabel('Tags, separated by commas').fill('admissions')
          await click('Save tags')
          await click('Pin document')
        },
      ],
      [
        'Application forms lets an authorised colleague complete an upload inside chat. Choose the upload form and post it; the resulting file belongs to the student checklist.',
        async ({ click, p }) => {
          await click('Application forms')
          await p
            .getByRole('combobox', { name: 'Application form', exact: true })
            .selectOption('upload')
          await click('Post form for a colleague')
          await click('Fill in form')
        },
      ],
    ],
    { actor: 'dev@example.test', scope: { grants: ['admissions', 'upload'], audience: 'agency' } },
  ),
  lesson(
    'agencies',
    'Approve an agency and invite its administrator',
    admin,
    'agencies',
    ['agencies', 'access'],
    'agencies',
    [
      [
        'Open a partner agency marked In review. Check the named contact and work email before authorising access.',
        async ({ row }) => row(/Willow Study Advisers/),
      ],
      [
        'Choose Approve and invite administrator. Enter the decision reason. Confirm only after verifying that the contact should control this agency’s workspace.',
        async ({ click, field }) => {
          await click('Approve and invite administrator')
          await field('Decision reason').fill(
            'Practice partnership review complete; contact confirmed.',
          )
        },
      ],
      [
        'Confirm the invitation. The agency becomes active and an invitation is queued for the named contact. The contact activates and verifies their email before signing in.',
        async ({ click, dialog }) => click('Approve and invite administrator', dialog()),
      ],
    ],
    { scope: { audience: 'internal' } },
  ),
  lesson(
    'roles',
    'Define permissions and invite a team member',
    admin,
    'access',
    ['access'],
    'access',
    [
      [
        'Open Roles and choose New role. Select the intended workspace before granting permissions.',
        async ({ tab, click }) => {
          await tab('Roles')
          await click('New role')
        },
      ],
      [
        'Name the role and select the permissions needed for the job. Save the role so it becomes available in the invitation form.',
        async ({ dialog, field, click }) => {
          await field('Role name').fill('Practice file reviewer')
          await dialog().getByRole('checkbox', { name: 'View applications', exact: true }).check()
          await click('Create role', dialog())
        },
      ],
      [
        'Open Team members and select Invite member. Enter the colleague’s work email and choose the new role. Review the workspace before creating the invitation.',
        async ({ click, tab, field }) => {
          await click('Close dialog')
          await tab('Team members')
          await click('Invite member')
          await field('Invitation email').fill('reviewer@example.test')
          await field('Role').selectOption({ label: 'Practice file reviewer' })
        },
      ],
    ],
    { scope: { audience: 'internal' } },
  ),
  lesson(
    'agency-roles',
    'Invite staff inside your own agency',
    admin,
    'access',
    ['access'],
    'access',
    [
      [
        'As an agency administrator, open Roles to inspect your agency’s roles. New role shows the permissions your agency can delegate.',
        async ({ tab, click }) => {
          await tab('Roles')
          await click('New role')
        },
      ],
      [
        'Name the role, select the permissions and save. Colleagues with this role share the agency workspace and its applications.',
        async ({ click, field, dialog }) => {
          await field('Role name').fill('Practice agency adviser')
          await dialog().getByRole('checkbox', { name: 'View applications', exact: true }).check()
          await click('Create role', dialog())
        },
      ],
      [
        'In Team members, choose Invite member, enter their individual address, and select the agency role. The invitation and verification emails guide them through activation.',
        async ({ click, tab, field }) => {
          await click('Close dialog')
          await tab('Team members')
          await click('Invite member')
          await field('Invitation email').fill('agency-adviser@example.test')
          await field('Role').selectOption({ label: 'Practice agency adviser' })
        },
      ],
    ],
    { actor: 'sara@example.test', scope: { audience: 'agency' } },
  ),
  lesson(
    'courses',
    'Add programmes, intakes and bulk course updates',
    admin,
    'courses',
    ['catalogue'],
    'courses',
    [
      [
        'In Course master, open New programme to enter the university, award, campus, intake, fees and evidence requirements. A different intake can have its own entry.',
        button('New programme'),
      ],
      [
        'For a spreadsheet update, close the blank form and choose Bulk upload courses. Download the sample CSV and use its column headings.',
        async ({ click }) => {
          await click('Close dialog')
          await click('Bulk upload courses')
        },
      ],
      [
        'Upload the completed CSV. Review the preview before importing. Here the repeated entry is skipped, while the distinct course is ready to create.',
        async ({ p }) => {
          const [head, row] = Papa.parse(
            (await readFile('public/course-import-template.csv', 'utf8')).trim(),
          ).data
          await p
            .getByLabel('Upload completed CSV')
            .setInputFiles({
              name: 'practice-courses.csv',
              mimeType: 'text/csv',
              buffer: Buffer.from(Papa.unparse([head, row, row])),
            })
        },
      ],
      [
        'Confirm the import and check the created and skipped totals. The catalogue retains the intake and requirements for future applications.',
        async ({ click, p }) => {
          await click('Import 1 course')
          await p.getByText('Created 1 · Skipped 1', { exact: true }).waitFor()
        },
      ],
    ],
  ),
  lesson(
    'reports',
    'Filter a report and interpret the chart',
    team,
    'reports',
    ['reports'],
    'reports',
    [
      [
        'Choose a report for the question you need to answer. The YSJ partner report groups recruitment measures by intake and campus.',
        button('YSJ partner report'),
      ],
      [
        'Change the chart measure to Enrolled to compare confirmed students. Use the source table to read the underlying counts.',
        async ({ p }) =>
          p.getByRole('figure').first().getByLabel('Measure').selectOption('Enrolled'),
      ],
      [
        'Open the report filters and select a breakdown. Check the cohort and reporting period before sharing a PDF or exported table where your role permits.',
        async ({ p }) => {
          await p.getByText('Filter report and choose breakdown', { exact: true }).click()
          await p.getByLabel('Breakdown').selectOption('campus')
        },
      ],
    ],
  ),
  lesson(
    'schedules',
    'Schedule a recurring report',
    admin,
    'settings',
    ['scheduleReports'],
    'settings',
    [
      [
        'In Settings, open Report schedules. Each row shows the report, recipient, frequency and next run date.',
        tab('Report schedules'),
      ],
      [
        'Open an existing schedule to check its recipient and current status. Pause a schedule when delivery should stop temporarily.',
        async ({ row }) => row(),
      ],
      [
        'Return to the list and choose New schedule. Set the report, breakdown, recipient email, frequency and first report date before saving.',
        async ({ click, field }) => {
          await click('Close dialog')
          await click('New report schedule')
          await field('Schedule name').fill('Weekly admissions review')
        },
      ],
    ],
  ),
  lesson(
    'controls',
    'Review stage controls and independent approvals',
    admin,
    'settings',
    ['catalogue', 'approve'],
    'settings',
    [
      [
        'Open Stage controls. A control can require supporting evidence or a second reviewer for a specific operation.',
        tab('Stage controls'),
      ],
      [
        'Open Stage approvals to find requests waiting for a decision. Select a request to see its application and the proposed action.',
        async ({ tab, row }) => {
          await tab('Stage approvals')
          await row()
        },
      ],
      [
        'Choose Approve request to review the confirmation form. The reviewer should be independent of the requester. Confirm only after checking the underlying record.',
        button('Approve request'),
      ],
    ],
  ),
  lesson(
    'templates',
    'Manage offer letter templates',
    admin,
    'settings',
    ['catalogue', 'offer'],
    'settings',
    [
      [
        'Open Offer templates under Settings. Choose the template for the relevant communication and review the signatory.',
        async ({ tab, row }) => {
          await tab('Offer templates')
          await row()
        },
      ],
      [
        'Choose Edit template to maintain the approved wording and merge fields. Check the programme, intake and conditions placeholders before saving a change.',
        button('Edit template'),
      ],
    ],
  ),
  lesson(
    'duplicates',
    'Review a possible duplicate student',
    admin,
    'settings',
    ['assess'],
    'settings',
    [
      [
        'Open Duplicate review and select an open match. Compare the referenced applications before deciding whether they belong to the same student.',
        async ({ tab, row }) => {
          await tab('Duplicate review')
          await row()
        },
      ],
      [
        'Use Link student identity only after checking the match. If the people are different, dismiss the match with a reason.',
        button('Link student identity'),
      ],
    ],
  ),
  lesson('audit', 'Trace changes in the audit log', admin, 'settings', ['audit'], 'settings', [
    [
      'Open the Audit log to see the event, actor, timestamp and record reference. Use these together to trace a change.',
      tab('Audit log'),
    ],
    [
      'Open an event to inspect its details. Use its reference when reviewing the corresponding student or investigating a handover.',
      async ({ row }) => row(),
    ],
  ]),
  lesson(
    'retention',
    'Review retention and held records',
    admin,
    'settings',
    ['retention'],
    'settings',
    [
      [
        'Open Retention to see the approved closure-based retention period and closed records available for review.',
        tab('Retention'),
      ],
      [
        'Review the policy before changing the retention period. A held record requires a separate decision before disposal; use anonymisation only after approval.',
        async ({ p }) => {
          const b = p
            .locator('main button')
            .filter({ hasText: /policy/i })
            .last()
          await b.click()
        },
      ],
    ],
  ),
)
function hr(id, title, grant, sub, steps) {
  return lesson(id, title, people, 'hr', [], 'hr', steps, { scope: { hr: grant }, setup: tab(sub) })
}
lessons.push(
  hr('employees', 'Maintain an employee profile', 'hrPeople', 'Employee directory', [
    [
      'Choose New employee in Employee directory. Enter the employee’s work email, department, manager and joining date.',
      async ({ click, field }) => {
        await click('New employee')
        await field('Employee name').fill('Practice adviser')
        await field('Workspace email').fill('practice-adviser@example.test')
      },
    ],
    [
      'Employment data and CRM sign-in are managed separately. Record the salary components here; invite the person to the correct workspace role under Roles and access.',
      async ({ field }) => {
        await field('Monthly basic pay').scrollIntoViewIfNeeded()
      },
    ],
  ]),
  hr('attendance', 'Record daily attendance', 'hrAttendance', 'Attendance', [
    [
      'Choose New attendance record and select the employee. Check the attendance date before choosing a status.',
      async ({ click, field }) => {
        await click('New attendance record')
        await field('Employee').selectOption({ index: 1 })
        await field('Attendance date').fill(day)
      },
    ],
    [
      'Choose Remote, Present, Leave or the applicable status, then save. Payroll uses attendance when calculating payable days for the period.',
      async ({ field, click, dialog }) => {
        await field('Attendance').selectOption('Remote')
        await click('Create attendance record', dialog())
      },
    ],
  ]),
  hr('payroll', 'Prepare, approve and pay monthly payslips', 'hrPayroll', 'Payroll', [
    [
      'Choose Prepare payroll run. Select the payroll month and review each included employee’s payable days.',
      async ({ click, dialog }) => {
        await click('Prepare payroll run')
        await dialog().getByLabel('Payroll month').fill('2027-02')
      },
    ],
    [
      'Enter deductions for the selected employees. For this practice run, include the first employee and explicitly enter the provident fund, professional tax and income tax amounts.',
      async ({ dialog }) => {
        const rows = dialog().locator('tbody tr')
        for (let i = 1; i < (await rows.count()); i++)
          await rows.nth(i).getByRole('checkbox').uncheck()
        const fields = rows.first().locator('input[type=number]')
        for (let i = 1; i < (await fields.count()); i++)
          await fields.nth(i).fill(i === 1 ? '1800' : '200')
      },
    ],
    [
      'Create draft payslips. Open a draft to review its gross pay, deductions and net pay before approval. Approved payslips can then be marked paid and printed.',
      async ({ click, dialog, p }) => {
        await click('Create draft payslips', dialog())
        await p.locator('tbody tr').filter({ hasText: 'Draft' }).first().locator('.rowbtn').click()
      },
    ],
  ]),
  hr('appraisals', 'Complete a performance review', 'hrReviews', 'Appraisals', [
    [
      'Select an appraisal at Self review. Check the review period, goals and employee before starting the review.',
      async ({ p }) =>
        p.locator('tbody tr').filter({ hasText: 'Self review' }).first().locator('.rowbtn').click(),
    ],
    [
      'Choose Submit self review and score delivery, quality and collaboration. Add comments. The next stages are manager review and final HR review.',
      async ({ click, field }) => {
        await click('Submit self review')
        await field('Review comments').fill(
          'Practice review: student handovers were completed on time.',
        )
      },
    ],
  ]),
  hr('bonuses', 'Review a proposed bonus', 'hrRelations', 'Bonuses', [
    [
      'Open the proposed bonus to review the employee, payroll month, amount and reason.',
      async ({ row }) => row(),
    ],
    [
      'Choose Approved when the award is authorised. Confirm the status to make it available for that employee’s payroll month.',
      async ({ click }) => click('Approved'),
    ],
  ]),
  hr('warnings', 'Record and follow up an employee warning', 'hrRelations', 'Warnings', [
    [
      'Open an existing warning. Check the level, reason and review date before following up with the employee.',
      async ({ row }) => row(),
    ],
    [
      'Return to Warnings and choose New warning. Select the employee and level, enter the reason and set the review date. The employee can acknowledge an active warning.',
      async ({ click, field }) => {
        await click('Close dialog')
        await click('New warning')
        await field('Employee').selectOption({ index: 1 })
        await field('Level').selectOption('Written')
      },
    ],
  ]),
  hr('lifecycle', 'Run an onboarding or exit checklist', 'hrLifecycle', 'Onboarding & exits', [
    [
      'Open Onboarding and exits and select a checklist. Review which items remain for this employee.',
      async ({ row }) => row(),
    ],
    [
      'To start a checklist, choose New checklist. Select Onboarding or Exit, set the date and enter one item per line. Complete exit checks before recording the final settlement.',
      async ({ click, field }) => {
        await click('Close dialog')
        await click('New checklist')
        await field('Employee').selectOption({ index: 1 })
        await field('Checklist').selectOption('Exit')
        await field('Checklist items, one per line').fill(
          'Return equipment\nConfirm final attendance',
        )
      },
    ],
  ]),
  hr('staff-files', 'Upload an employee document', 'hrDocs', 'Employee documents', [
    [
      'Choose New employee document. Select the employee and give the file a name that describes its purpose.',
      async ({ click, field }) => {
        await click('New employee document')
        await field('Employee').selectOption({ index: 1 })
        await field('Document name').fill('Practice training acknowledgement')
      },
    ],
    [
      'Choose the visibility before attaching the file. HR only limits access to HR staff. Employee and HR makes it available to the employee as well.',
      async ({ field, upload, click, dialog }) => {
        await field('Visibility').selectOption('Employee and HR')
        await field('Document').setInputFiles(upload('Practice training.txt'))
        await click('Create employee document', dialog())
      },
    ],
  ]),
  lesson(
    'self-service',
    'Find your own payslip and review requests',
    people,
    'hr',
    ['self'],
    'hr',
    [
      [
        'Open People and HR from your personal workspace. The tabs show records your role is authorised to see.',
        async ({ p }) => p.locator('.areaTabs').scrollIntoViewIfNeeded(),
      ],
      [
        'Choose Payroll and open your published payslip to inspect the period and net pay. Open Appraisals to see your own review requests.',
        async ({ tab, row, click }) => {
          await tab('Payroll')
          await row()
          await click('Close dialog')
          await tab('Appraisals')
        },
      ],
    ],
    { actor: 'rohan@example.test' },
  ),
  lesson(
    'journey-tour',
    'Follow a student from enquiry to enrolment',
    intake,
    'cases',
    ['admissions'],
    'cases',
    [
      [
        'The journey begins with an enquiry. An adviser follows up until the student registers and the enquiry is marked Applied. The registered student can now have one or more university applications.',
        async ({ p }) => p.getByLabel('Filter records').selectOption('Draft'),
      ],
      [
        'Open a draft. Collect and review the required evidence, using shared student documents and a programme-specific statement of purpose. Submit the completed file for a decision.',
        async ({ row, click }) => {
          await row()
          await click('Documents')
        },
      ],
      [
        'Next, admissions assesses the file. It can request replacements, record a rejection, or record acceptance and upload the university offer. Here is a case at Conditional offer.',
        async ({ student, click }) => {
          await student('Conditional offer')
          await click('Stages')
        },
      ],
      [
        'After the offer, Conversion books two mocks, records feedback and schedules the formal interview. A pass leads to deposit verification; eligible cases can also take a resit.',
        async ({ student, click }) => {
          await student('Mock PCI 2')
          await click('Interviews')
        },
      ],
      [
        'Compliance checks the deposit, financial evidence, TB decision and offer conditions before CAS is issued. It then checks individual visa requirements and records submission and outcome.',
        async ({ student, click }) => {
          await student('CAS issued')
          await click('Documents')
        },
      ],
      [
        'Finally record travel, arrival and the university’s enrolment confirmation. Open History on this enrolled example to see who handled each stage and when.',
        async ({ student, click }) => {
          await student('Enrolled')
          await click('History')
        },
      ],
    ],
  ),
  lesson(
    'mobile',
    'Navigate the mobile workspace',
    team,
    'home',
    [],
    'home',
    [
      [
        'On a phone, use the labelled bottom bar to switch between your most-used pages. Tap More to see the rest of your workspace.',
        button('More'),
      ],
      [
        'Close More and open the navigation menu at the top left. Only modules available to this role appear here.',
        async ({ click }) => {
          await click('Close dialog')
          await click('Open navigation')
        },
      ],
      [
        'Open Applications and tap a student’s name to see their dashboard. For an install option, open Account; supported browsers can add Hallbridge to the home screen.',
        async ({ click, p, row }) => {
          await click('Applications', p.locator('aside nav'))
          await row()
          await click('Account')
        },
      ],
    ],
    {
      setup: async ({ p }) => p.setViewportSize({ width: 390, height: 844 }),
      scope: { grants: ['admissions'] },
    },
  ),
)
lessons.push(
  lesson(
    'visa-submit',
    'Record a visa submission against the checked requirements',
    intake,
    'cases',
    ['progress'],
    'cases',
    [
      [
        'Start with a case at CAS issued. Review the individual checklist, selecting only circumstances that apply. In this fictional example no additional circumstances apply and the passport is already accepted.',
        async ({ click, field }) => {
          await click('Actions')
          await click('Set visa document requirements')
          await field('Review confirmation').selectOption({ index: 1 })
        },
      ],
      [
        'Confirm the checklist and open Record visa submission. Enter the GWF reference and submission date from the visa record.',
        async ({ click, dialog, field }) => {
          await click('Set visa document requirements', dialog())
          await click('Record visa submission')
          await fill(field, { 'GWF reference': 'DEMO-GWF-270', 'Submission date': day })
        },
      ],
      [
        'Confirm submission to move to Visa submitted. The visa outcome is recorded separately once the decision arrives.',
        async ({ click, dialog }) => {
          await click('Record visa submission', dialog())
          await click('Overview')
        },
      ],
    ],
    { setup: at('CAS issued') },
  ),
  lesson(
    'replacements',
    'Request a replacement and review the new version',
    intake,
    'cases',
    ['assess', 'upload'],
    'cases',
    [
      [
        'During assessment, choose Request replacement. Identify the specific document and explain what must change so the student knows what to provide.',
        async ({ click, field }) => {
          await click('Actions')
          await click('Request replacement')
          await field('Document').selectOption('Passport')
          await field('Reason for replacement').fill(
            'Please upload a legible copy of the identity page.',
          )
        },
      ],
      [
        'Confirm the request. In Documents, use the passport upload control to attach the corrected file. The previous version stays in the history.',
        async ({ click, field, dialog, upload }) => {
          await click('Request replacement', dialog())
          await click('Documents')
          await click('Upload Passport')
          await field('Document file').setInputFiles(upload('Replacement passport.txt'))
          await click('Save file', dialog())
        },
      ],
      [
        'Open Review evidence, choose Passport, and record the decision and notes. Confirm the review before returning the file to admissions.',
        async ({ click, field, dialog }) => {
          await click('Actions')
          await click('Review evidence')
          await field('Document').selectOption('Passport')
          await field('Decision').selectOption('Accepted')
          await field('Decision notes').fill('Replacement is legible.')
          await click('Review evidence', dialog())
        },
      ],
    ],
    { setup: at('Assessment') },
  ),
  lesson(
    'super-admin',
    'Override a stage and verify its audit trail',
    admin,
    'settings',
    ['audit', 'admissions'],
    'cases',
    [
      [
        'Open the student and select Actions. Expand Sensitive actions. The designated super administrator can override a stage when the normal workflow needs an authorised correction.',
        async ({ click, p }) => {
          await click('Actions')
          await p.locator('summary').filter({ hasText: 'Sensitive actions' }).click()
          await click('Override application stage')
        },
      ],
      [
        'Choose the corrected stage and enter a specific reason. Check the application before applying the override; it updates the journey and reconciles outstanding work.',
        async ({ field, click, dialog }) => {
          await field('New application stage').selectOption('Submitted')
          await field('Reason for override').fill(
            'Practice correction: the university is awaiting a fresh review.',
          )
          await click('Apply override', dialog())
        },
      ],
      [
        'Open the audit log in Settings. Review the override entry to confirm the actor, previous stage, new stage and recorded reason.',
        async ({ route, tab, row }) => {
          await route('settings')
          await tab('Audit log')
          await row(/Super admin override/)
        },
      ],
    ],
    { setup: at('Assessment'), scope: { superAdmin: true } },
  ),
  lesson(
    'chat-oversight',
    'Review an agency conversation as administrator',
    admin,
    'chat',
    [],
    'chat',
    [
      [
        'Use the agency room selector to review a specific partner’s conversation. Each agency has its own room.',
        async ({ p }) => p.getByLabel('Agency room').selectOption('meridian'),
      ],
      [
        'Switch from general chat to a student application in that agency. Open pinned documents to see the versions colleagues shared for that case.',
        async ({ p }) => {
          const select = p.locator('.chatcontext select').last()
          const id = await p.evaluate(
            () =>
              JSON.parse(localStorage.getItem('hallbridge.sample.v1')).applicationChat[0].caseId,
          )
          await select.selectOption(id)
          await p.getByText('Pinned documents (1)').click()
        },
      ],
    ],
    { scope: { audience: 'internal' } },
  ),
)
lessons.push(
  lesson(
    'agency-profile',
    'Review your agency profile and contacts',
    team,
    'agencies',
    [],
    'agencies',
    [
      [
        'Open Partner agencies in your agency workspace. Select your agency name to review the contact details and partnership status.',
        async ({ row }) => row(/Northstar/),
      ],
      [
        'Check that the named contact and communication preference are current. Your agency workspace limits the applications and conversations that your team can access.',
        async ({ dialog }) => dialog().getByRole('heading').first().scrollIntoViewIfNeeded(),
      ],
    ],
    { actor: 'sara@example.test', scope: { audience: 'agency' } },
  ),
  lesson(
    'room',
    'Send an agency message or attachment',
    team,
    'chat',
    [],
    'chat',
    [
      [
        'In Agency chat, use General for an internal conversation that is independent of a university application. Write a message for your team.',
        async ({ p }) =>
          p
            .getByLabel('Message', { exact: true })
            .fill('The practice intake checklist is ready for review.'),
      ],
      [
        'Attach a file and select Send. Open the posted attachment to retrieve it. For a file already on a student checklist, switch to that application room and share the existing version instead.',
        async ({ p, click, upload }) => {
          await p.locator('input[type=file]').setInputFiles(upload('Practice intake checklist.txt'))
          await click('Send')
          await p
            .locator('.chatfeed')
            .getByText('The practice intake checklist is ready for review.')
            .waitFor()
        },
      ],
    ],
    { actor: 'dev@example.test', scope: { audience: 'agency' } },
  ),
  lesson(
    'exceptions',
    'Handle rejection, a resit or a deferral',
    intake,
    'cases',
    ['assess', 'progress'],
    'cases',
    [
      [
        'For an unsuccessful university decision, open Sensitive actions and choose Reject application. Enter the decision date and reason. A configured second review sends the request for independent approval.',
        async ({ click, p, field, dialog }) => {
          await click('Actions')
          await p.locator('summary').filter({ hasText: 'Sensitive actions' }).click()
          await click('Request approval · Reject application')
          await fill(field, {
            'Decision reason': 'Practice decision: published entry conditions not met.',
            'Decision date': day,
          })
          await click('Request approval · Reject application', dialog())
        },
      ],
      [
        'For an interview that needs a further attempt, use Book PCI resit at Formal PCI. Enter the reason, appointment, time zone and owner. The case now awaits the resit result.',
        async ({ student, click, field, dialog }) => {
          await student('Formal PCI')
          await click('Actions')
          await click('Book PCI resit')
          await fill(field, {
            'Resit reason': 'University offered another interview date.',
            'Interview date and time': '2027-02-15T10:00',
            'Time zone': 'Asia/Kolkata',
          })
          await field('Interview owner').selectOption('anika@example.test')
          await click('Book PCI resit', dialog())
        },
      ],
      [
        'When enrolment is deferred, record Deferred with the date and university source. The file can later return for enrolment confirmation. Keep the history so the next employee can follow up.',
        async ({ student, click, field, dialog }) => {
          await student('Travel')
          await click('Actions')
          await click('Record enrolment')
          await field('Enrolment status').selectOption('Deferred')
          await fill(field, {
            'Confirmation date': day,
            'Confirmation source': 'University confirmed transfer to a later intake.',
          })
          await click('Record enrolment', dialog())
          await click('History')
        },
      ],
    ],
    { setup: at('Submitted') },
  ),
)
