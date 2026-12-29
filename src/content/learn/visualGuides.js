// Examples for exploring a topic. These never read or write someone's check-in or cycle.
export const VISUAL_GUIDES = {
  skin: {
    title: 'How does a spot form?',
    hint: 'Tap a stage to see inside a pore.',
    shortcut: 'See a spot form',
    source: { label: 'MedlinePlus', url: 'https://medlineplus.gov/ency/article/000873.htm' },
    options: ['Open pore', 'Build-up', 'Inflamed'],
    captions: [
      'Oil travels up the pore to the surface of your skin.',
      'Oil and dead skin cells can build up and block the pore.',
      'The skin around a blocked pore can swell into a spot.',
    ],
  },
  periods: {
    title: 'Why do period dates shift?',
    hint: 'Change the cycle length to see the dates move.',
    shortcut: 'Compare cycles',
    source: { label: 'Office on Women’s Health', url: 'https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle' },
    options: [28, 30, 32],
  },
  tiredness: {
    title: 'Plan your night',
    hint: 'Pick a wake-up time to find your bedtime.',
    shortcut: 'Sleep planner',
    source: { label: 'NIH · Sleep needs', url: 'https://www.nhlbi.nih.gov/health/sleep/how-much-sleep' },
  },
  body: {
    title: 'What changes in puberty?',
    hint: 'Choose a change to see what happens.',
    shortcut: 'Explore puberty',
    source: { label: 'NIH · Signs of puberty', url: 'https://www.nichd.nih.gov/health/topics/puberty/conditioninfo/symptoms' },
    options: ['Growth', 'Skin', 'Body hair'],
    captions: [
      'You might grow taller in bursts. Everyone grows at their own pace.',
      'Your skin can make more oil during puberty, which can lead to spots.',
      'New hair may grow under your arms or around your genitals. Timing varies.',
    ],
  },
}

// The skin lesson already covers pore stages. Keep the original interactive
// guide available in Quick answers and give the care tips their own bookmark.
export const GUIDE_SHEETS = {
  ...VISUAL_GUIDES,
  'breakout-care': {
    topic: 'skin',
    title: 'Caring for a breakout',
    shortcut: 'Breakout care',
    tips: [
      'Wash gently with your fingertips and a mild cleanser. Pat your skin dry.',
      'Leave spots alone if you can. Picking or scrubbing can irritate your skin.',
    ],
    source: {
      label: 'American Academy of Dermatology',
      url: 'https://www.aad.org/public/diseases/acne/skin-care/tips',
    },
  },
}

const monthName = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })

// Use a fixed example and calendar days, independent of the device's timezone.
export function exampleStarts(days) {
  return [0, 1, 2].map(index => {
    const date = new Date(Date.UTC(2026, 4, 2 + index * days))
    return { month: monthName.format(date), day: date.getUTCDate() }
  })
}
