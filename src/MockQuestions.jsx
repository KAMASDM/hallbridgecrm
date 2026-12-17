import React from 'react'

const rounds = {
  1: {
    title: 'Study plans and course fit',
    instruction:
      'Ask in English and let the student answer in their own words. Pick one answer to explore with “Can you give me an example?”',
    questions: [
      'What first made you want to study this subject? Describe a project, job or experience that influenced you.',
      'Why study in the UK at this point in your education or career?',
      'Which other course did you seriously consider? What tipped your decision towards this one?',
      'Choose a module from your programme. What would you like to learn from it, and how would you use that knowledge?',
      'Which resource at your chosen campus would you use in a typical study week?',
      'What role would you like to pursue after graduation, and which skills do you still need to develop for it?',
    ],
  },
  2: {
    title: 'Finances, practical plans and follow-up',
    instruction:
      'Revisit one point from the first mock. Ask for specific examples, let the student identify anything they need to verify, and record one follow-up action.',
    questions: [
      'What did you check after our first interview, and how would you answer that question today?',
      'Using your offer letter, walk me through your tuition fee, any payment already made and the balance you expect to pay.',
      'How will you fund that balance and your living expenses? Explain your plan without sharing account numbers.',
      'Where are you considering living? What rent and travel costs did you find, and how would you get to your campus?',
      'If your accommodation costs more than you have budgeted, what would you adjust?',
      'Imagine explaining this course choice to a future employer. What specific work would it prepare you to do?',
    ],
  },
}

export function MockQuestions({ round, expanded = false }) {
  const { title, instruction, questions } = rounds[round]
  return (
    <details className="mock-questions span2" open={expanded}>
      <summary>
        Mock {round} practice questions · {title}
      </summary>
      <p>{instruction}</p>
      <ol>
        {questions.map((question) => (
          <li key={question}>{question}</li>
        ))}
      </ol>
    </details>
  )
}
