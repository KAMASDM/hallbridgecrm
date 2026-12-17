import { actions, field, stages } from './catalog.js'

export const applicationStages = [
  ...new Set([
    ...stages,
    ...Object.values(actions).flatMap((action) => [
      ...(action.from || []),
      ...(action.to ? [action.to] : []),
    ]),
    'Visa refused',
    'Visa withdrawn',
    'Did not enrol',
  ]),
]
export const enquiryStages = [
  'New',
  'Contacted',
  'Counselling in progress',
  'Ready to apply',
  'Applied',
  'Closed',
]
export function overrideFields(type) {
  return [
    field(
      'target',
      type === 'cases' ? 'New application stage' : 'New enquiry status',
      'select',
      type === 'cases' ? applicationStages : enquiryStages,
    ),
    field('reason', 'Reason for override', 'textarea'),
  ]
}
