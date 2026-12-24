import React, { useEffect, useState } from 'react'
import { Modal } from './ui'
import { getNoticeActivity } from './service'

export default function NoticeDetails({ notice, close }) {
  const [groups, setGroups] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    getNoticeActivity(notice.id)
      .then((rows) => active && setGroups(rows))
      .catch((e) => active && setError(e.message))
    return () => {
      active = false
    }
  }, [notice.id])
  const time = (value) =>
    new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <Modal title="Notice activity" kicker={notice.subject} close={close} wide>
      <div className="pad">
        {notice.file && <p>Attachment · {notice.file.name}</p>}
        {error ? (
          <p role="alert">{error}</p>
        ) : !groups ? (
          <p role="status">Loading activity…</p>
        ) : (
          groups.map(({ agency, people }, i) => (
            <section key={i}>
              <h3>{agency}</h3>
              {people.length ? (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Last read</th>
                        {notice.file && <th>Last download</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {people.map((p) => (
                        <tr key={JSON.stringify([p.email, p.preview])}>
                          <td>
                            {p.name || p.email}
                            {p.name && <small>{p.email}</small>}
                            {p.preview && <small>Acting as {p.preview}</small>}
                          </td>
                          <td>
                            {p.readAt
                              ? time(p.readAt)
                              : p.read
                                ? 'Read · time unavailable'
                                : 'No read recorded'}
                          </td>
                          {notice.file && (
                            <td>
                              {p.downloadedAt ? time(p.downloadedAt) : 'No download recorded'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No activity recorded yet.</p>
              )}
            </section>
          ))
        )}
      </div>
    </Modal>
  )
}
