import React, { useEffect, useState } from 'react'

let pendingPrompt
function changed() {
  window.dispatchEvent(new Event('hallbridge-install'))
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  pendingPrompt = event
  changed()
})
window.addEventListener('appinstalled', () => {
  pendingPrompt = null
  changed()
})

export function InstallApp({ suggest = false }) {
  const [, update] = useState(0)
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const repaint = () => update((n) => n + 1)
    window.addEventListener('hallbridge-install', repaint)
    return () => window.removeEventListener('hallbridge-install', repaint)
  }, [])
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null
  if (suggest && (!pendingPrompt || sessionStorage.getItem('hb-install-dismissed'))) return null
  async function install() {
    if (!pendingPrompt) return setHelp(true)
    const prompt = pendingPrompt
    pendingPrompt = null
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch {
      setHelp(true)
    }
    changed()
  }
  return (
    <div className="installapp">
      <button className="secondary" onClick={install}>
        Install Hallbridge
      </button>
      {suggest && (
        <button
          className="link"
          onClick={() => {
            sessionStorage.setItem('hb-install-dismissed', '1')
            changed()
          }}
        >
          Later
        </button>
      )}
      {help && (
        <p>
          On iPhone or iPad, open this site in Safari and choose Share → Add to Home Screen. On
          other devices, look for Install app in your browser menu.
        </p>
      )}
    </div>
  )
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
