import { mkdirSync, writeFileSync } from 'node:fs'
import {
  categories,
  renderMessage,
  renderTaskReminder,
  renderVerificationEmail,
} from '../functions/lib/catalog.js'
const dir = new URL('../templates/email/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const category of Object.keys(categories)) {
  const msg =
    category === 'reminder'
      ? renderTaskReminder(
          '{{recipient_name}}',
          { caseId: true, name: '{{task_name}}', due: '{{due_date}}' },
          {
            name: '{{student_name}}',
            course: '{{course}}',
            university: '{{university}}',
            intake: '{{intake}}',
          },
        )
      : renderMessage(category, '{{recipient_name}}', '{{reference}}', '{{message}}')
  writeFileSync(
    new URL(category + '.html', dir),
    msg.html.replaceAll('%7B%7Breference%7D%7D', '{{reference_urlencoded}}') + '\n',
  )
}
writeFileSync(
  new URL('verify-email.html', dir),
  renderVerificationEmail('{{recipient_name}}', '{{workspace}}', '%LINK%').html + '\n',
)
