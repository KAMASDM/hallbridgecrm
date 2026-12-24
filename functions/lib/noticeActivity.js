export const isPartnerNotice = (row) =>
  row?.shared === true &&
  row.direction === 'Outgoing' &&
  ['agency', 'concern', 'appreciation'].includes(row.category)

export async function noticeActivity(db, admin, id) {
  if (
    admin.org !== 'hallbridge' ||
    admin.roleId !== 'administrator' ||
    !admin.grants.includes('access') ||
    !admin.grants.includes('messages')
  )
    throw Error('Administrator access required')
  const notice = await db.get('messages', id)
  if (!isPartnerNotice(notice)) throw Error('Notice unavailable')
  const copies = notice.noticeGroup
    ? await db.find('messages', 'noticeGroup', notice.noticeGroup)
    : [notice]
  const groups = await Promise.all(
    copies.map(async (copy) => {
      const people = new Map()
      function person(email, preview = '') {
        const key = JSON.stringify([email, preview])
        if (!people.has(key))
          people.set(key, { email, preview, name: '', read: false, readAt: '', downloadedAt: '' })
        return people.get(key)
      }
      for (const email of copy.readBy || []) person(email).read = true
      for (const e of await db.find('audit', 'reference', copy.id)) {
        const action = e.name?.replace(/^Agent view · /, '')
        if (
          !e.email ||
          !['messages · noticeOpened', 'messages · read', 'Evidence downloaded'].includes(action)
        )
          continue
        const p = person(e.email, e.preview)
        p.name = e.actor || p.name
        if (action === 'Evidence downloaded') {
          if (e.created > p.downloadedAt) p.downloadedAt = e.created
        } else {
          p.read = true
          if (e.created > p.readAt) p.readAt = e.created
        }
      }
      return {
        agency: copy.name,
        people: [...people.values()].sort((a, b) => a.email.localeCompare(b.email)),
      }
    }),
  )
  return groups.sort((a, b) => a.agency.localeCompare(b.agency))
}
