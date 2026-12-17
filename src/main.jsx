import { hrCan, hrAccess } from '../functions/lib/people.js'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import {
  CircleUserRound,
  BookOpenCheck,
  House,
  GraduationCap,
  SquareCheck,
  Send,
  LayoutDashboard,
  BookOpen,
  Files,
  UsersRound,
  ListChecks,
  Building2,
  MessagesSquare,
  ChartNoAxesCombined,
  BriefcaseBusiness,
  ShieldCheck,
  Settings2,
  Menu,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Check,
  LogOut,
  ArrowUpRight,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import { auth, load, run, resetPractice, demoMode, demoUser, mode } from './service'
import { baseRoles, internal, field } from '../functions/lib/catalog'
import { appliedEnquiry } from '../functions/lib/enquiries.js'
import { forms, hrTypes, titles } from '../functions/lib/forms'
import { C, Avatar, Empty, Modal, FormDialog } from './ui'
import Auth, { Brand } from './Auth'
import { InstallApp } from './InstallApp'
import { Dashboard } from './Dashboard'
import { Guidance } from './Guidance'
import { samplePeople } from './sample'
import AgencyChat from './AgencyChat'
import { chatAdmin } from '../functions/lib/engine.js'
import Reports from './Reports'
import { RecordList, Record, Composer, singular } from './Records'
const groups = [
  [
    'Workspace',
    [
      ['home', 'Overview', LayoutDashboard],
      ['tasks', 'Work queue', ListChecks, 'tasks'],
      ['cases', 'Applications', Files, 'admissions'],
      ['leads', 'Direct enquiries', UsersRound, 'leads'],
    ],
  ],
  [
    'Relationships',
    [
      ['agencies', 'Partner agencies', Building2, 'agencies'],
      ['messages', 'Communications', MessagesSquare, 'messages'],
      ['chat', 'Agency chat', MessagesSquare],
    ],
  ],
  [
    'Management',
    [
      ['courses', 'Course master', BookOpen, 'catalogue'],
      ['reports', 'Reports', ChartNoAxesCombined, 'reports'],
      ['hr', 'People & HR', BriefcaseBusiness],
      ['access', 'Roles & access', ShieldCheck, 'access'],
      ['settings', 'Settings', Settings2],
    ],
  ],
]
const quickTabs = [
  ['home', 'Home', House],
  ['cases', 'Students', GraduationCap],
  ['tasks', 'Tasks', SquareCheck],
  ['messages', 'Inbox', Send],
]
const subtabs = {
  hr: hrTypes,
  access: ['members', 'roles'],
  settings: [
    'courses',
    'schedules',
    'controls',
    'approvals',
    'offerTemplates',
    'flags',
    'audit',
    'retention',
  ],
}
function App() {
  const [state, SS] = useState(null),
    [failure, EF] = useState(''),
    [ready, RD] = useState(false),
    [loading, L] = useState(true),
    [page, P] = useState(location.hash.slice(1) || 'home'),
    [sub, U] = useState(''),
    [filter, F] = useState(''),
    [record, O] = useState(null),
    [spec, V] = useState(null),
    [composeDialog, CP] = useState(null),
    [menu, M] = useState(false),
    [utility, J] = useState(''),
    [q, Q] = useState(''),
    [guide, setGuide] = useState(false),
    [toast, N] = useState('')
  const epoch = useRef(0)
  const refresh = useCallback(async () => {
    const attempt = ++epoch.current
    if (!demoMode() && !auth.currentUser?.emailVerified) {
      SS(null)
      EF('')
      L(false)
      return
    }
    try {
      const next = await load()
      if (epoch.current === attempt) {
        SS(next)
        EF('')
      }
    } catch (e) {
      if (epoch.current === attempt) {
        SS(null)
        EF(e.message)
      }
    } finally {
      if (epoch.current === attempt) L(false)
    }
  }, [])
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        RD(user?.uid || 'signed-out')
        refresh()
      }),
    [refresh],
  )
  useEffect(() => {
    if (!state || demoMode()) return
    const reload = () => {
      if (!document.hidden) refresh()
    }
    window.addEventListener('focus', reload)
    const t = setInterval(reload, 60000)
    return () => {
      window.removeEventListener('focus', reload)
      clearInterval(t)
    }
  }, [!!state, refresh])
  useEffect(() => {
    const h = () => {
      P(location.hash.slice(1) || 'home')
      U('')
      O(null)
      V(null)
      CP(null)
      J('')
      M(false)
    }
    window.addEventListener('hashchange', h)
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        J('Search')
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', h)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => N(''), 3500)
    return () => clearTimeout(t)
  }, [toast])
  if (!ready || loading)
    return (
      <div className="hb-launch" role="status">
        <Brand />
        <p>Opening your workspace…</p>
        <span className="hb-loadbar" />
      </div>
    )
  if (!state) return <Auth failure={failure} reload={refresh} />
  const { actor, data } = state,
    allowed = (p) => actor.grants.includes(p)
  const activeGroups = groups
    .map(([g, links]) => [
      g,
      links.filter(([key, , , p]) =>
        key === 'chat'
          ? actor.org !== internal || chatAdmin(actor)
          : key === 'agencies' && actor.org !== internal
            ? true
            : key === 'hr'
              ? hrAccess(actor) || allowed('self')
              : key === 'settings'
                ? ['catalogue', 'audit', 'retention', 'assess', 'approve', 'scheduleReports'].some(
                    allowed,
                  )
                : !p || allowed(p),
      ),
    ])
    .filter((g) => g[1].length)
  const [, studentId, studentTab] = page.startsWith('student/') ? page.split('/') : []
  const active =
      activeGroups.flatMap((x) => x[1]).find((x) => x[0] === (studentId ? 'cases' : page)) ||
      groups[0][1][0],
    current = active[0]
  const tablist = (subtabs[current] || []).filter((k) =>
      current === 'hr'
        ? allowed('self') || (k === 'employees' && hrAccess(actor)) || hrCan(actor, k)
        : k === 'schedules'
          ? allowed('scheduleReports')
          : k === 'approvals'
            ? allowed('approve')
            : ['controls', 'offerTemplates'].includes(k)
              ? allowed('catalogue')
              : k === 'flags'
                ? allowed('assess')
                : k === 'audit'
                  ? allowed('audit')
                  : k === 'courses'
                    ? allowed('catalogue')
                    : k === 'retention'
                      ? allowed('retention')
                      : true,
    ),
    type = tablist.includes(sub) ? sub : tablist[0] || current
  function nav(key, filter = '') {
    F(filter)
    P(key)
    U('')
    M(false)
    J('')
    location.hash = key
    window.scrollTo(0, 0)
  }
  const open = (type, id) => {
    J('')
    if (type === 'cases') {
      O(null)
      nav('student/' + id)
    } else O({ type, id })
  }
  async function command(type, op, d, r) {
    const id = await run({ type, op, data: d, ...(r ? { id: r.id, version: r.updated } : {}) })
    await refresh()
    V(null)
    N(
      op === 'compose'
        ? 'Communication queued'
        : type === 'cases' && r && id !== r.id && op !== 'note'
          ? 'Submitted for independent approval'
          : 'Changes saved',
    )
    return id
  }
  function applicationForm(leadId) {
    const enquiries = data.leads.filter(appliedEnquiry).sort((a, b) => a.name.localeCompare(b.name))
    const ready = allowed('leads')
      ? data.leads
          .filter((r) => r.status === 'Ready to apply' && !r.caseId && !r.closed && !r.disposed)
          .sort((a, b) => a.name.localeCompare(b.name))
      : []
    function confirmReady() {
      V({
        title: 'Confirm student registration',
        kicker: 'University admissions',
        fields: [
          field(
            'leadId',
            'Ready enquiry',
            'select',
            ready.map((r) => [r.id, r.name + ' · ' + (r.email || r.id)]),
          ),
        ],
        initial: { leadId: ready.length === 1 ? ready[0].id : '' },
        nextHint:
          'Confirm once the student has registered. This changes the enquiry status to Applied and selects the student on the application form.',
        submit: 'Mark as Applied and continue',
        save: async ({ leadId }) => {
          const lead = ready.find((r) => r.id === leadId)
          await command(
            'leads',
            'status',
            {
              status: 'Applied',
              next: 'Select university programmes',
              reason: 'Student registration confirmed',
            },
            lead,
          )
          V({ kind: 'application', leadId })
        },
      })
    }
    return {
      layout: 'application',
      title: 'New application',
      kicker: 'University admissions',
      initial: { leadId },
      fields: [
        field(
          'leadId',
          'Applied enquiry',
          'select',
          enquiries.map((r) => [r.id, r.name + ' · ' + (r.email || r.id)]),
        ),
        {
          ...field('courseIds', 'University programmes and intakes', 'courses'),
          after: 'leadId',
        },
        { ...forms.cases.find((f) => f.key === 'admissionsCircumstances'), after: 'leadId' },
      ],
      nextHint: enquiries.length
        ? 'Your selection uses the existing student record. Continue to upload the documents required for each programme.'
        : ready.length
          ? 'After confirming registration, choose a university programme and continue to documents.'
          : 'No Applied enquiries are available. An adviser can mark an enquiry as Applied in the enquiries workspace.',
      submit: 'Continue to documents',
      canSubmit: (v) => !!v.leadId && !!v.courseIds?.length,
      preview: (v) => {
        const lead = enquiries.find((row) => row.id === v.leadId)
        if (!lead && ready.length)
          return (
            <div className="nextpreview">
              <strong>
                {ready.length === 1
                  ? '1 enquiry is ready to apply'
                  : ready.length + ' enquiries are ready to apply'}
              </strong>
              <p>Confirm registration to move a ready enquiry into the Applied list.</p>
              <button type="button" className="secondary" onClick={confirmReady}>
                Process a ready enquiry
              </button>
            </div>
          )
        if (!lead)
          return !enquiries.length && allowed('leads') ? (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                V(null)
                O(null)
                nav('leads')
              }}
            >
              Open enquiries
            </button>
          ) : null
        const available = data.courses.some(
          (c) =>
            c.status === 'Active' &&
            !data.cases.some(
              (app) => !app.disposed && app.leadId === lead.id && app.courseId === c.id,
            ),
        )
        return (
          <p className="notice">
            {available
              ? [lead.name, lead.phone, lead.destination].filter(Boolean).join(' · ')
              : 'No additional active programmes are available for this enquiry.'}
          </p>
        )
      },
      save: async (d) => {
        const id = await command('cases', 'create', d)
        O(null)
        nav('student/' + id + '/documents')
      },
    }
  }
  const create = (type, leadId = '') => {
    if (type === 'cases') {
      V({ kind: 'application', leadId })
      return
    }
    const fields =
      ['members', 'roles'].includes(type) && actor.org === internal
        ? [
            field('org', 'Workspace', 'select', [
              [internal, 'Hallbridge'],
              ...data.agencies.filter((g) => g.status === 'Active').map((g) => [g.id, g.name]),
            ]),
            ...(type === 'roles'
              ? [
                  field(
                    'alsoInternal',
                    'Also create this role in Hallbridge',
                    'select',
                    ['No', 'Yes'],
                    false,
                  ),
                ]
              : []),
            ...forms[type],
          ]
        : forms[type]
    V({
      layout: type === 'leads' ? 'enquiry' : undefined,
      title: (type === 'members' ? 'Invite ' : 'New ') + singular[type],
      kicker: titles[type],
      fields,
      nextHint:
        type === 'agencies'
          ? 'Saving creates an agency in review. Open the agency and choose Approve and invite administrator to email its named contact.'
          : type === 'leads'
            ? 'Your assigned adviser follows up here. Once the student registers, update the enquiry to Applied. Choose Start application on this enquiry to select a programme and upload documents.'
            : type === 'roles'
              ? 'After saving, assign this role in Team members.'
              : type === 'members'
                ? 'The invitee will receive an activation email and then verify their address.'
                : undefined,
      initial: {
        org: actor.org,
        ...(type === 'courses' ? { university: 'York St John University' } : {}),
        owner: type === 'leads' ? '' : actor.email,
        ...(type === 'leads'
          ? {
              country: 'India',
              destination: 'UK',
              visaRefusal: 'No',
              source: 'Direct enquiry',
              interest: 'To be discussed',
              next: 'Contact student',
              due: new Date().toLocaleDateString('en-CA'),
            }
          : {}),
        preference: 'Email and WhatsApp',
        date: new Date().toISOString().slice(0, 10),
      },
      submit: type === 'members' ? 'Create invitation' : 'Create ' + singular[type],
      save: async (d) => {
        const id = await command(type, 'create', d)
        open(type, id)
      },
    })
  }
  function compose(type, record) {
    CP({ type, record })
  }
  const role =
    baseRoles.find((r) => r[0] === actor.roleId)?.[1] ||
    data.roles.find((r) => r.id === actor.roleId)?.name ||
    'Team member'
  const count = data.tasks.filter((x) => x.status !== 'Done').length
  return (
    <C.Provider
      value={{
        actor,
        data,
        allowed,
        nav,
        open,
        create,
        command,
        form: V,
        compose,
        notify: N,
        refresh,
      }}
    >
      <div className="shell">
        {menu && (
          <button aria-label="Close navigation" className="scrim" onClick={() => M(false)} />
        )}
        <aside className={menu ? 'shown' : ''}>
          <Brand />
          <div className="workspacename">
            <span className="wsicon">
              <Building2 size={16} />
            </span>
            <span>
              {actor.org === internal
                ? 'India admissions'
                : data.agencies[0]?.name || 'Agency portal'}
              <small>{demoMode() ? 'Sample workspace' : 'Live workspace'}</small>
            </span>
          </div>
          <nav>
            {activeGroups.map(([g, links]) => (
              <div className="navgroup" key={g}>
                <h3>{g}</h3>
                {links.map(([k, l, Icon]) => (
                  <button key={k} className={k === current ? 'active' : ''} onClick={() => nav(k)}>
                    <Icon size={18} strokeWidth={1.7} />
                    {l}
                    {k === 'tasks' && count > 0 && <span className="navcount">{count}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <button className="profile" onClick={() => J('Account')}>
            <Avatar name={actor.name} />
            <span>
              <b>{actor.name}</b>
              <small>{role}</small>
            </span>
            <ChevronDown size={15} />
          </button>
        </aside>
        <main className="workspace">
          <header className="top">
            <button className="icon mobile" aria-label="Open navigation" onClick={() => M(true)}>
              <Menu size={20} />
            </button>
            <div className="crumb">
              <img
                src="/images/hallbridge-mark.webp"
                alt="Hallbridge Education"
                width="34"
                height="33"
              />
              Workspace
              <ChevronRight size={13} />
              <b>{studentId ? 'Student dashboard' : active[1]}</b>
            </div>
            <div className="toptools">
              <button
                className="icon"
                title="My role guide"
                aria-label="My role guide"
                onClick={() => {
                  setGuide((v) => !v)
                  window.scrollTo(0, 0)
                }}
              >
                <BookOpenCheck size={19} />
              </button>
              <button
                className="searchlaunch"
                onClick={() => {
                  J('Search')
                  Q('')
                }}
              >
                <Search size={15} />
                Search workspace<kbd>⌘ K</kbd>
              </button>
              <button
                aria-label="Notifications"
                className="icon bell"
                onClick={() => J('Notifications')}
              >
                <Bell size={18} />
                {count > 0 && <i />}
              </button>
              <button aria-label="Account" className="avatarbtn" onClick={() => J('Account')}>
                <Avatar size={32} name={actor.name} />
              </button>
            </div>
          </header>
          <div className="content">
            <Guidance
              key={actor.email + actor.roleId}
              actor={actor}
              role={role}
              groups={activeGroups}
              page={page}
              nav={nav}
              openGuide={guide}
              setOpenGuide={setGuide}
              blocked={!!(utility || menu || spec || record || composeDialog)}
            />
            <InstallApp suggest />
            {tablist.length > 0 && (
              <div className="tabs areaTabs">
                {tablist.map((t) => (
                  <button key={t} className={type === t ? 'on' : ''} onClick={() => U(t)}>
                    {titles[t] || 'Retention'}
                  </button>
                ))}
              </div>
            )}
            {studentId ? (
              current === 'cases' && data.cases.some((r) => r.id === studentId) ? (
                <Record
                  key={studentId + (studentTab || '')}
                  initialTab={studentTab === 'documents' ? 'Documents' : 'Overview'}
                  type="cases"
                  id={studentId}
                  close={() => nav('cases')}
                />
              ) : (
                <Empty text="This application is unavailable in your workspace." />
              )
            ) : current === 'home' ? (
              <Dashboard />
            ) : current === 'chat' ? (
              <AgencyChat />
            ) : current === 'reports' ? (
              <Reports />
            ) : type === 'retention' ? (
              <Retention />
            ) : (
              <RecordList key={type + '-' + filter} type={type} initial={filter} />
            )}
          </div>
          <div className="bottomnav" role="navigation" aria-label="Quick navigation">
            {quickTabs
              .filter(([key]) => activeGroups.some(([, links]) => links.some(([k]) => k === key)))
              .map(([key, label, Icon]) => (
                <button
                  key={key}
                  aria-label={label}
                  title={label}
                  aria-current={current === key ? 'page' : undefined}
                  onClick={() => nav(key)}
                >
                  <Icon size={23} strokeWidth={1.8} />
                  <span>{label}</span>
                </button>
              ))}
            <button
              aria-label="More"
              title="More"
              aria-haspopup="dialog"
              aria-expanded={utility === 'More options'}
              aria-current={quickTabs.some(([key]) => key === current) ? undefined : 'true'}
              onClick={() => J('More options')}
            >
              <CircleUserRound size={23} strokeWidth={1.8} />
              <span>More</span>
            </button>
          </div>
        </main>
      </div>
      {record && <Record key={record.type + record.id} {...record} close={() => O(null)} />}
      {spec && (
        <FormDialog
          key={spec.kind || spec.title}
          spec={spec.kind === 'application' ? applicationForm(spec.leadId) : spec}
          close={() => V(null)}
        />
      )}
      {composeDialog && <Composer {...composeDialog} close={() => CP(null)} />}
      {utility && (
        <Modal title={utility} close={() => J('')}>
          <div className="pad">
            {utility === 'More options' ? (
              <>
                <button className="listline" onClick={() => J('Account')}>
                  <span>
                    {actor.name}
                    <small>Account</small>
                  </span>
                  <Avatar name={actor.name} />
                </button>
                {activeGroups.map(([label, items]) => (
                  <section key={label}>
                    <h3>{label}</h3>
                    {items.map(([key, title, Icon]) => (
                      <button className="listline" key={key} onClick={() => nav(key)}>
                        <span>{title}</span>
                        <Icon size={17} />
                      </button>
                    ))}
                  </section>
                ))}
                <InstallApp />
              </>
            ) : utility === 'Search' ? (
              <>
                <label className="search">
                  <Search size={16} />
                  <input
                    autoFocus
                    placeholder="Search names, references and courses"
                    value={q}
                    onChange={(e) => Q(e.target.value)}
                  />
                </label>
                {Object.entries(data)
                  .flatMap(([t, rows]) =>
                    rows
                      .filter(
                        (r) =>
                          q &&
                          [r.id, r.name, r.course, r.subject].some((v) =>
                            String(v || '')
                              .toLowerCase()
                              .includes(q.toLowerCase()),
                          ),
                      )
                      .map((r) => [t, r]),
                  )
                  .slice(0, 30)
                  .map(([t, r]) => (
                    <button className="listline" key={t + r.id} onClick={() => open(t, r.id)}>
                      <span>
                        {r.name || r.subject || r.id}
                        <small>
                          {titles[t] || t} · {r.id}
                        </small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
              </>
            ) : utility === 'Notifications' ? (
              <>
                {data.tasks
                  .filter((t) => t.status !== 'Done')
                  .map((t) => (
                    <button key={t.id} className="listline" onClick={() => open('tasks', t.id)}>
                      {t.name}
                      <small>{t.due}</small>
                    </button>
                  ))}
                {!count && <Empty text="No outstanding work." />}
              </>
            ) : (
              <>
                <h3>{actor.name}</h3>
                <InstallApp />
                <p>
                  {actor.email} · {role}
                </p>
                {demoMode() ? (
                  <>
                    <label>
                      Sample role
                      <select
                        value={demoUser()}
                        onChange={(e) => {
                          sessionStorage.setItem('hb-user', e.target.value)
                          location.hash = 'home'
                          location.reload()
                        }}
                      >
                        {samplePeople.map((person) => (
                          <option key={person.id} value={person.id}>
                            {baseRoles.find((r) => r[0] === person.roleId)?.[1]} · {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {demoUser() === samplePeople[0].email && (
                      <section>
                        <h4>Client testing</h4>
                        <p>
                          This browser has its own practice records. Course intakes, agency
                          accounts, roles and settings are kept when you clear or restore practice
                          records.
                        </p>
                        {[true, false].map((restore) => (
                          <button
                            key={String(restore)}
                            className="secondary"
                            onClick={async () => {
                              const action = restore
                                ? 'Restore practice scenarios'
                                : 'Clear practice records'
                              if (
                                !window.confirm(
                                  action +
                                    '? This replaces student, chat, HR and activity records in this browser.',
                                )
                              )
                                return
                              try {
                                await resetPractice(restore)
                                location.reload()
                              } catch (err) {
                                N(err.message)
                              }
                            }}
                          >
                            {restore ? 'Restore practice scenarios' : 'Clear practice records'}
                          </button>
                        ))}
                      </section>
                    )}
                    <button className="primary" onClick={() => mode(false)}>
                      Open live sign-in
                      <ArrowUpRight size={15} />
                    </button>
                  </>
                ) : (
                  <button
                    className="secondary"
                    onClick={async () => {
                      await signOut(auth)
                      location.reload()
                    }}
                  >
                    <LogOut size={15} />
                    Sign out
                  </button>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </C.Provider>
  )
}
function Retention() {
  const { data, open, form, command } = React.useContext(C),
    rows = [...data.cases.map((r) => ['cases', r]), ...data.leads.map((r) => ['leads', r])].filter(
      ([, r]) => r.closed,
    )
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>
            Retention review<span>.</span>
          </h1>
          <p>Closed records, legal holds and disposal reviews.</p>
        </div>
        <button
          className="secondary"
          onClick={() =>
            form({
              title: 'Approve retention policy',
              fields: [
                field('years', 'Years from final closure', 'number'),
                field('reason', 'Approval reference and rationale', 'textarea'),
              ],
              initial: { years: data.policies[0]?.years || 2 },
              save: (d) => command('policies', 'configure', d),
            })
          }
        >
          Retention policy
        </button>
      </div>
      <div className="card pad">
        {rows.map(([t, r]) => (
          <button key={r.id} className="listline" onClick={() => open(t, r.id)}>
            {r.name}
            <small>{r.hold ? 'On hold' : 'Closed ' + r.closed.slice(0, 10)}</small>
          </button>
        ))}
        {!rows.length && <Empty text="No closed records awaiting review." />}
      </div>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
