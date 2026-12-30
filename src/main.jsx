import { Pipeline, StaffNotices } from './Relationships'
import { previewEmail } from './service'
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
  CircleAlert,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import { auth, load, run, resetPractice, demoMode, demoUser, mode } from './service'
import { baseRoles, internal, field, rights } from '../functions/lib/catalog'
import { studentFields, uidField } from '../functions/lib/student.js'
import { forms, hrTypes, titles } from '../functions/lib/forms'
import { C, Avatar, Due, Empty, Modal, FormDialog, Tabs } from './ui'
import { today } from './context'
import { guardNavigation } from './modal'
import { CommandPalette } from './CommandPalette'
import { QuickCreate } from './QuickCreate'
import Auth, { Brand, invitationEmail } from './Auth'
import { InstallApp } from './InstallApp'
import { Dashboard, StageDashboard } from './Dashboard'
import { Tutorials } from './Tutorials'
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
      ['stage-dashboard', 'Hallbridge stage dashboard', ChartNoAxesCombined, 'admissions'],
      ['interviews', 'Pre-CAS Interview', ListChecks, 'admissions'],
    ],
  ],
  [
    'Relationships',
    [
      ['pipeline', 'Agent application pipeline', ChartNoAxesCombined, 'admissions'],
      ['staff', 'Staff announcements', Send],
      ['agencies', 'Partner agencies', Building2, 'agencies'],
      ['messages', 'Communications', Send, 'messages'],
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
      ['help', 'Help & tutorials', BookOpenCheck],
    ],
  ],
]
const agencyGroups = [
  [
    'Workspace',
    [
      ['home', 'Overview', LayoutDashboard],
      ['cases', 'Applications', Files, 'admissions'],
      ['tasks', 'Work queue', ListChecks, 'tasks'],
      ['messages', 'Communications', Send, 'messages'],
      ['chat', 'Agency chat', MessagesSquare, 'messages'],
      ['reports', 'Reports', ChartNoAxesCombined, 'reports'],
    ],
  ],
  [
    'Agency',
    [
      ['agencies', 'My agency', Building2, 'access'],
      ['access', 'Roles & access', ShieldCheck, 'access'],
      ['help', 'Help & tutorials', BookOpenCheck],
    ],
  ],
]

function navigationFor(actor) {
  const allowed = (p) => actor.grants.includes(p)
  const agency = actor.org !== internal
  return (agency ? agencyGroups : groups)
    .map(([name, links]) => [
      name,
      links.filter(([key, , , permission]) => {
        if (!agency && key === 'chat') return chatAdmin(actor)
        if (key === 'hr') return hrAccess(actor) || allowed('self')
        if (key === 'settings')
          return ['catalogue', 'audit', 'retention', 'assess', 'approve', 'scheduleReports'].some(
            allowed,
          )
        return !permission || allowed(permission)
      }),
    ])
    .filter(([, links]) => links.length)
}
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
    [page, P] = useState(invitationEmail ? 'home' : location.hash.slice(1) || 'home'),
    [sub, U] = useState(() => history.state?.sub || ''),
    [filter, F] = useState(''),
    [record, O] = useState(null),
    [spec, V] = useState(null),
    [composeDialog, CP] = useState(null),
    [menu, M] = useState(false),
    [utility, J] = useState(''),
    [rail, setRail] = useState(() => localStorage.getItem('hb-rail') === 'on'),
    [scrolled, setScrolled] = useState(false),
    [guide, setGuide] = useState(false),
    [toast, setToast] = useState(null)
  // Filters and searches survive opening a record and coming back.
  const listMemory = useRef({})
  const N = useCallback(
    (message, tone) =>
      setToast({
        at: Date.now(),
        text: message?.message || String(message),
        tone: tone || (message instanceof Error ? 'error' : 'ok'),
      }),
    [],
  )
  const drawer = useRef(null)
  const menuButton = useRef(null)
  useEffect(() => {
    if (!menu) return
    const node = drawer.current
    const opener = menuButton.current
    const wide = matchMedia('(min-width: 901px)')
    const onResize = () => {
      if (wide.matches) M(false)
    }
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    node.querySelector('[aria-current="page"], nav button')?.focus()
    function keys(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        M(false)
        return
      }
      if (e.key !== 'Tab') return
      const items = [...node.querySelectorAll('button:not(:disabled)')].filter(
        (el) => el.getClientRects().length,
      )
      if (!items.length) return
      e.preventDefault()
      const current = items.indexOf(document.activeElement)
      const next =
        current < 0
          ? e.shiftKey
            ? items.length - 1
            : 0
          : (current + (e.shiftKey ? -1 : 1) + items.length) % items.length
      items[next].focus()
    }
    document.addEventListener('keydown', keys)
    wide.addEventListener('change', onResize)
    return () => {
      document.removeEventListener('keydown', keys)
      wide.removeEventListener('change', onResize)
      document.body.style.overflow = before
      if (!wide.matches && !document.querySelector('dialog[open]')) opener?.focus()
    }
  }, [menu])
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
    let position = history.state?.hbPosition ?? 0
    history.replaceState({ ...history.state, hbPosition: position }, '')
    let restoring = false
    const h = () => {
      const target = history.state?.hbPosition ?? position + 1
      history.replaceState({ ...history.state, hbPosition: target }, '')
      if (restoring && target === position) {
        restoring = false
        return
      }
      guardNavigation(
        () => {
          position = target
          P(location.hash.slice(1) || 'home')
          U(history.state?.sub || '')
          O(null)
          V(null)
          CP(null)
          J('')
          M(false)
        },
        () => {
          if (target === position) return
          restoring = true
          history.go(position - target)
        },
      )
    }
    window.addEventListener('hashchange', h)
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        if (document.querySelector('.discard') || document.querySelector('aside.shown')) return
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
    const t = setTimeout(() => setToast(null), toast.tone === 'error' ? 8000 : 3500)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 56)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    if (!state) {
      document.title = 'Hallbridge · Admissions workspace'
      return
    }
    const links = navigationFor(state.actor).flatMap(([, items]) => items)
    const [key, id] = page.split('/')
    const module = links.find(([k]) => k === (key === 'student' ? 'cases' : key))
    const name =
      key === 'student' && module
        ? state.data.cases.find((r) => r.id === id)?.name || 'Student'
        : module?.[1] || 'Overview'
    document.title = name + ' · Hallbridge'
  }, [page, state])
  useEffect(() => {
    if (!invitationEmail || !state || state.actor.email !== invitationEmail) return
    const url = new URL(location.href)
    if (url.searchParams.get('action') === 'activate') {
      url.searchParams.delete('action')
      if (url.hash.startsWith('#invite=')) url.hash = 'home'
      history.replaceState(history.state, '', url)
    }
  }, [state])
  if (!ready || loading)
    return (
      <div className="hb-launch" role="status">
        <Brand />
        <p>Opening your workspace…</p>
        <span className="hb-loadbar" />
      </div>
    )
  const leavePreview = () => {
    const url = new URL(location.href)
    url.searchParams.delete('preview')
    url.hash = 'agencies'
    location.assign(url)
  }
  if (!state && previewEmail)
    return (
      <section className="card pad">
        <p>{failure || 'Agent preview unavailable.'}</p>
        <button onClick={leavePreview}>Exit preview</button>
      </section>
    )
  if (
    !demoMode() &&
    invitationEmail &&
    auth.currentUser &&
    auth.currentUser.email?.toLowerCase() !== invitationEmail
  ) {
    return (
      <section className="card pad">
        <h1>Switch accounts to activate this invitation</h1>
        <p>
          This invitation is for {invitationEmail}. You are signed in as {auth.currentUser.email}.
        </p>
        <button
          className="primary"
          onClick={async () => {
            await signOut(auth)
            location.reload()
          }}
        >
          Sign out and activate invitation
        </button>
        <a href="/?workspace=live">Keep current account</a>
      </section>
    )
  }
  if (!state) return <Auth failure={failure} reload={refresh} />
  const { actor, data } = state,
    allowed = (p) => actor.grants.includes(p)
  const activeGroups = navigationFor(actor)
  const [, studentId, studentTab] = page.startsWith('student/') ? page.split('/') : []
  const active =
      activeGroups
        .flatMap((x) => x[1])
        .find((x) => x[0] === (studentId ? 'cases' : page.startsWith('help/') ? 'help' : page)) ||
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
  function nav(key, filter = '', keep = false) {
    if (!keep) delete listMemory.current[key]
    F(filter)
    P(key)
    U('')
    M(false)
    J('')
    location.hash = key
    window.scrollTo(0, 0)
  }
  const open = (type, id) => {
    if (type === 'leads') {
      const app = data.cases.find((r) => r.leadId === id)
      return app ? nav('student/' + app.id + '/details') : nav('cases')
    }
    if (type === 'staffNotices') return nav('staff')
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
  function applicationForm() {
    const fields = [
      ...studentFields,
      { ...uidField, required: false },
      field('courseId', 'Course and intake', 'course', undefined, false),
    ]
    return {
      title: 'New application',
      fields,
      groups: [
        ['Student details', studentFields.filter((f) => f.required).map((f) => f.key)],
        ['Course', ['courseId']],
        [
          'Additional student details',
          [...studentFields.filter((f) => !f.required).map((f) => f.key), uidField.key],
        ],
      ],
      submit: 'Create application',
      save: async (d) => {
        const id = await command('cases', 'create', d)
        O(null)
        nav('student/' + id + '/details')
      },
    }
  }
  const create = (type, leadId = '', agency = null) => {
    if (type === 'cases' || type === 'leads') {
      V({ kind: 'application' })
      return
    }
    const fields =
      ['members', 'roles'].includes(type) && actor.org === internal && !agency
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
      title: (type === 'members' ? 'Invite ' : 'New ') + singular[type],
      kicker: agency?.name || titles[type],
      fields,
      nextHint:
        type === 'agencies'
          ? 'Saving creates an agency in review. Open the agency and choose Approve and invite administrator to email its named contact.'
          : type === 'roles'
            ? 'After saving, assign this role in Team members.'
            : type === 'members'
              ? 'The invitee will receive an activation email and then verify their address.'
              : undefined,
      initial: {
        org: agency?.id || actor.org,
        ...(type === 'courses' ? { university: 'York St John University' } : {}),
        owner: actor.email,
        preference: 'Email and WhatsApp',
        date: new Date().toISOString().slice(0, 10),
      },
      submit: type === 'members' ? 'Create invitation' : 'Create ' + singular[type],
      save: async (d) => {
        const id = await command(type, 'create', d)
        if (agency) open('agencies', agency.id)
        else open(type, id)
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
  const outstanding = data.tasks
    .filter((x) => x.status !== 'Done')
    .sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))
  const count = outstanding.length,
    overdue = outstanding.filter((x) => x.due && x.due < today()).length
  const start = (fn) => () => {
    J('')
    fn()
  }
  const creates = [
    allowed('intake') && {
      name: 'New application',
      hint: 'Create a student application',
      Icon: GraduationCap,
      run: start(() => create('cases')),
    },
    allowed('tasks') && {
      name: 'New task',
      hint: 'Assign a follow-up',
      Icon: ListChecks,
      run: start(() => create('tasks')),
    },
    allowed('messages') && {
      name: 'Compose message',
      hint: 'Email or WhatsApp',
      Icon: MessageSquareText,
      run: start(() => compose()),
    },
  ].filter(Boolean)
  const place = studentId ? 'Student dashboard' : active[1],
    section = activeGroups.find(([, links]) => links.includes(active))?.[0] || 'Workspace'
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
        listMemory,
      }}
    >
      <div className={'shell' + (rail ? ' rail' : '')}>
        {menu && (
          <button aria-hidden="true" tabIndex={-1} className="scrim" onClick={() => M(false)} />
        )}
        <aside
          ref={drawer}
          id="workspace-sidebar"
          className={menu ? 'shown' : ''}
          role={menu ? 'dialog' : undefined}
          aria-modal={menu || undefined}
          aria-label={menu ? 'Workspace navigation' : undefined}
        >
          {menu && (
            <button
              className="icon drawer-close"
              aria-label="Close navigation"
              onClick={() => M(false)}
            >
              <X size={19} />
            </button>
          )}
          <div className="brandrow">
            <Brand />
            <span className="brandname">
              Hallbridge
              <small>Education CRM</small>
            </span>
          </div>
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
          <nav aria-label="Main">
            {activeGroups.map(([g, links]) => (
              <div className="navgroup" key={g}>
                <h3>{g}</h3>
                {links.map(([k, l, Icon]) => (
                  <button
                    key={k}
                    title={rail ? l : undefined}
                    className={k === current ? 'active' : ''}
                    aria-current={k === current ? 'page' : undefined}
                    onClick={() => nav(k)}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{l}</span>
                    {k === 'tasks' && count > 0 && <span className="navcount">{count}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <button
            className="railtoggle"
            onClick={() => {
              setRail(!rail)
              localStorage.setItem('hb-rail', rail ? 'off' : 'on')
            }}
          >
            {rail ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            <span>{rail ? 'Expand sidebar' : 'Collapse sidebar'}</span>
          </button>
          <button
            className="profile"
            onClick={() => {
              M(false)
              J('Account')
            }}
          >
            <Avatar name={actor.name} />
            <span>
              <b>{actor.name}</b>
              <small>{role}</small>
            </span>
            <ChevronDown size={15} />
          </button>
        </aside>
        <main inert={menu} className={'workspace' + (scrolled ? ' scrolled' : '')}>
          <header className="top">
            <button
              className="icon mobile"
              aria-label="Open navigation"
              ref={menuButton}
              aria-controls="workspace-sidebar"
              aria-expanded={menu}
              onClick={() => M(true)}
            >
              <Menu size={21} />
            </button>
            <div className="crumb">
              <img src="/images/hallbridge-mark.webp" alt="" width="34" height="33" />
              <span>{section}</span>
              <ChevronRight size={13} />
              <b>{place}</b>
            </div>
            <div className="toptools">
              <button className="searchlaunch" onClick={() => J('Search')}>
                <Search size={17} />
                <span>Search workspace</span>
                <kbd>⌘ K</kbd>
              </button>
              <QuickCreate items={creates} />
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
                aria-label="Notifications"
                className="icon bell"
                title={overdue ? overdue + ' overdue' : 'Notifications'}
                onClick={() => J('Notifications')}
              >
                <Bell size={19} />
                {(count > 0 ||
                  data.staffNotices.some((n) => n.recipient === actor.email && !n.readAt)) && (
                  <i className={overdue ? 'urgent' : ''} />
                )}
              </button>
              <button aria-label="Account" className="avatarbtn" onClick={() => J('Account')}>
                <Avatar size={34} name={actor.name} />
              </button>
            </div>
          </header>
          <div className="content">
            {previewEmail && (
              <div className="cardhead">
                <strong>Viewing as {actor.name} · Actions are recorded in the audit log</strong>
                <details>
                  <summary>Effective permissions</summary>
                  <ul>
                    {actor.grants
                      .filter((p) => p !== 'leads')
                      .map((p) => (
                        <li key={p}>{rights[p] || p}</li>
                      ))}
                  </ul>
                </details>
                <button onClick={leavePreview}>Exit preview</button>
              </div>
            )}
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
            <div className="view" key={current === 'help' ? current : page}>
              {tablist.length > 0 && (
                <Tabs
                  className="areaTabs"
                  label={active[1] + ' sections'}
                  items={tablist.map((t) => [t, titles[t] || 'Retention'])}
                  value={type}
                  change={(t) => {
                    U(t)
                    history.replaceState({ ...history.state, sub: t }, '')
                  }}
                />
              )}
              {studentId ? (
                current === 'cases' && data.cases.some((r) => r.id === studentId) ? (
                  <Record
                    key={studentId + (studentTab || '')}
                    initialTab={
                      history.state?.tab ||
                      (studentTab === 'documents'
                        ? 'Documents'
                        : studentTab === 'details'
                          ? 'Student details'
                          : 'Overview')
                    }
                    type="cases"
                    id={studentId}
                    close={() => nav('cases', '', true)}
                  />
                ) : (
                  <Empty text="This application is unavailable in your workspace." />
                )
              ) : current === 'help' ? (
                <Tutorials
                  actor={actor}
                  groups={activeGroups}
                  lessonId={page.split('/')[1]}
                  nav={nav}
                />
              ) : current === 'home' ? (
                <Dashboard />
              ) : current === 'stage-dashboard' && actor.org === 'hallbridge' ? (
                <StageDashboard />
              ) : current === 'interviews' ? (
                <RecordList type="cases" interviews />
              ) : current === 'pipeline' ? (
                <Pipeline />
              ) : current === 'staff' ? (
                <StaffNotices />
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
                  <span className="tabicon">
                    <Icon size={22} strokeWidth={1.9} />
                    {key === 'tasks' && count > 0 && <em>{count > 99 ? '99+' : count}</em>}
                  </span>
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
              <span className="tabicon">
                <CircleUserRound size={22} strokeWidth={1.9} />
              </span>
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
        <Modal
          title={utility}
          close={() => J('')}
          variant={utility === 'Search' ? 'palette' : 'panel'}
        >
          {utility === 'Search' ? (
            <CommandPalette
              groups={activeGroups}
              creates={creates}
              execute={(run) => {
                J('')
                guardNavigation(run)
              }}
            />
          ) : (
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
              ) : utility === 'Notifications' ? (
                <>
                  {count > 0 && (
                    <p className="paneltally">
                      {overdue > 0 ? <b>{overdue} overdue</b> : 'Nothing overdue'} · {count} open
                    </p>
                  )}
                  {data.staffNotices
                    .filter((n) => n.recipient === actor.email && !n.readAt)
                    .map((n) => (
                      <button key={n.id} className="listline" onClick={() => nav('staff')}>
                        {n.name}
                        <small>Staff announcement</small>
                      </button>
                    ))}
                  {outstanding.slice(0, 40).map((t) => (
                    <button key={t.id} className="listline" onClick={() => open('tasks', t.id)}>
                      <span>
                        {t.name}
                        <small>
                          {data.cases.find((c) => c.id === t.caseId)?.name || t.caseId || 'General'}
                        </small>
                      </span>
                      <Due value={t.due} />
                    </button>
                  ))}
                  {allowed('tasks') && count > 0 && (
                    <button className="secondary block" onClick={() => nav('tasks')}>
                      Open work queue
                    </button>
                  )}
                  {!count && <Empty text="No outstanding work." />}
                </>
              ) : (
                <>
                  <h3>{actor.name}</h3>
                  <InstallApp />
                  <p>
                    {actor.email} · {role}
                  </p>
                  {previewEmail ? (
                    <button onClick={leavePreview}>Exit preview</button>
                  ) : demoMode() ? (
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
                                  N(err)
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
          )}
        </Modal>
      )}
      {toast && <Toast key={toast.at} {...toast} close={() => setToast(null)} />}
    </C.Provider>
  )
}
// Shown in the top layer so a message is never hidden behind an open drawer.
function Toast({ text, tone, close }) {
  const ref = useRef(null)
  useEffect(() => ref.current.showPopover?.(), [])
  return (
    <div
      ref={ref}
      popover="manual"
      role={tone === 'error' ? 'alert' : 'status'}
      className={'toast ' + tone}
    >
      {tone === 'error' ? <CircleAlert size={18} /> : <Check size={17} />}
      <span>{text}</span>
      <button className="icon" aria-label="Dismiss message" onClick={close}>
        <X size={15} />
      </button>
    </div>
  )
}
function Retention() {
  const { data, open, form, command } = React.useContext(C),
    rows = [...data.cases.map((r) => ['cases', r])].filter(([, r]) => r.closed)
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
