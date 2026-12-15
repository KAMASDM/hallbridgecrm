import { mkdirSync, writeFileSync } from 'node:fs'
import { categories, renderMessage } from '../functions/lib/catalog.js'
const dir = new URL('../templates/email/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const category of Object.keys(categories)) {
  const msg = renderMessage(category, '{{recipient_name}}', '{{reference}}', '{{message}}')
  writeFileSync(
    new URL(category + '.html', dir),
    msg.html.replaceAll('%7B%7Breference%7D%7D', '{{reference_urlencoded}}') + '\n',
  )
}
