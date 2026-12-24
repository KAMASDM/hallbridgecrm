import { documentTypes } from '../functions/lib/documents.js'

const aliases = {
  'Mark sheet/Transcript': ['transcript', 'marksheet', 'mark sheet'],
  Passport: ['passport', 'p ind', 'passport no', 'passport number'],
  'Class 10 marksheet': [
    'class 10',
    'class x',
    '10th',
    'ssc marksheet',
    'secondary school examination',
  ],
  'Class 12 marksheet': [
    'class 12',
    'class xii',
    '12th',
    'hsc marksheet',
    'senior school certificate examination',
  ],
  'Statement of purpose': ['sop', 'personal statement', 'statement of intent'],
  CV: ['resume', 'curriculum vitae', 'cv'],
  'English language evidence': [
    'ielts',
    'toefl',
    'pearson test of english',
    'pte academic',
    'test report form',
  ],
  'Academic references': [
    'academic reference',
    'letter of recommendation',
    'academic recommendation',
    'lor',
  ],
  'UG transcript': ['bachelor transcript', 'undergraduate transcript', 'bachelors transcript'],
  'UG degree certificate': ['bachelor degree certificate', 'undergraduate degree certificate'],
  'PG transcript': ['master transcript', 'postgraduate transcript', 'masters transcript'],
  'PG degree certificate': ['master degree certificate', 'postgraduate degree certificate'],
  'Interim undergraduate transcript': ['interim transcript', 'provisional transcript'],
  'Work reference': ['employment reference', 'experience letter', 'employer reference'],
  'Approved-clinic TB certificate': [
    'tb certificate',
    'tuberculosis screening',
    'tuberculosis certificate',
  ],
  'Education loan confirmation': ['education loan', 'student loan letter'],
  'ATAS clearance certificate': ['atas certificate', 'academic technology approval scheme'],
}
function normalize(value) {
  return (
    ' ' +
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() +
    ' '
  )
}
export function classifyDocument(text) {
  const words = normalize(text)
  const matches = documentTypes.filter((type) =>
    [type, ...(aliases[type] || [])].some((hint) => words.includes(normalize(hint))),
  )
  // Prefer a specific interim transcript over its broader undergraduate category.
  if (matches.includes('Interim undergraduate transcript') && matches.includes('UG transcript'))
    matches.splice(matches.indexOf('UG transcript'), 1)
  return matches.length === 1 ? matches[0] : ''
}
export async function identifyDocument(file) {
  const filename = file.name.replace(/\.[^.]+$/, '')
  const byName = classifyDocument(filename)
  if (byName) return byName
  const { readDocumentText } = await import('./readDocumentText')
  return classifyDocument(await readDocumentText(file))
}
