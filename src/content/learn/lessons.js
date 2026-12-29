import { VISUAL_GUIDES, exampleStarts } from './visualGuides.js'

// Examples are deliberately independent of the tracker and the sleep planner.
export const LESSONS = {
  periods: {
    name: 'Periods',
    overview: 'Cycles, flow and period colours',
    reads: ['period-101', 'your-cycle', 'period-colours'],
    title: 'Counting a cycle',
    sources: [VISUAL_GUIDES.periods.source],
    steps: [
      ['Counting a cycle', 'The first day of your period is day one of your cycle. In this example, that’s May 2.'],
      ['The next day one', 'If your next period starts on May 30, the last cycle ran from May 2 to May 29. That’s 28 days.'],
      ['Cycles can vary', 'Move the next start date to see the count change. Your own cycles can vary from month to month.'],
    ],
    example: { label: 'Next period', anchor: 'Starts May 2', min: 18, max: 44, step: 1, initial: 28 },
  },
  skin: {
    name: 'Skin',
    overview: 'Spots, skin care and hormones',
    reads: ['acne-hair-hormones', 'talking-to-your-doctor'],
    title: 'How a spot forms',
    sources: [VISUAL_GUIDES.skin.source],
    steps: [
      ['Inside a pore', 'A pore is a tiny opening in your skin. Oil travels up through it to the surface.'],
      ['A tiny blockage', 'Sometimes oil and dead skin cells collect in the opening. The buildup can block the pore.'],
      ['From pore to spot', 'Tap a stage to compare.'],
    ],
    example: { label: 'Pore stage', options: ['Open pore', 'Buildup', 'Spot'], initial: 2 },
  },
  tiredness: {
    name: 'Sleep',
    overview: 'Your body clock and bedtime',
    reads: ['sleep-and-pain', 'food-and-your-cycle'],
    title: 'Your body clock',
    sources: [
      { label: 'NIH · Your body clock', url: 'https://www.nhlbi.nih.gov/health/sleep-deprivation/body-clock' },
      VISUAL_GUIDES.tiredness.source,
    ],
    steps: [
      ['Your body clock', 'During puberty, your body clock can shift later. You might feel wide awake at your old bedtime.'],
      ['The sleep signal', 'Melatonin is a hormone that helps you feel sleepy. In your teens, your body can start releasing it later in the evening.'],
      ['A night in hours', 'Move bedtime to compare nights with the same wake-up time. Time in bed includes time awake.'],
    ],
    // Minutes from midnight, continuing into the following morning.
    example: { label: 'Bedtime', anchor: 'Wake 7 am', min: 1200, max: 1500, step: 15, initial: 1320 },
  },
  body: {
    name: 'Body changes',
    overview: 'Growth, body hair and puberty',
    reads: ['acne-hair-hormones', 'whats-normal', 'talking-to-your-doctor'],
    title: 'Growth spurts',
    sources: [VISUAL_GUIDES.body.source],
    steps: [
      ['Growth spurts', 'During puberty, you can grow faster for a while. That burst of growth is called a growth spurt.'],
      ['Different timing', 'A friend your age might grow taller before you do. Growth spurts can start at different times.'],
      ['Growing in bursts', 'Move through six months with two saplings. Like people, each has its own stretch of faster growth.'],
    ],
    example: { label: 'Month of growth', hideLabel: true, anchor: 'Two saplings', min: 0, max: 6, step: 1, initial: 3 },
  },
}

// Only choose from articles already visible in the reader's library.
export function topicReads(topic, visibleArticles) {
  return LESSONS[topic].reads
    .map(slug => visibleArticles.find(article => article.slug === slug))
    .filter(Boolean)
}

export function lessonExample(topic, value) {
  if (topic === 'periods') {
    const date = days => {
      const { month, day } = exampleStarts(days)[1]
      return month + ' ' + day
    }
    const label = date(value)
    return { label, detail: value + ' days', end: date(value - 1), spoken: label + ', ' + value + ' days' }
  }
  if (topic === 'tiredness') {
    const hours = Math.floor(value / 60)
    const label = (hours % 12 || 12) + ':' + String(value % 60).padStart(2, '0') + (hours >= 24 ? ' am' : ' pm')
    const minutes = 24 * 60 + 7 * 60 - value
    const detail = Math.floor(minutes / 60) + 'h' + (minutes % 60 ? ' ' + minutes % 60 + 'm' : '')
    return { label, detail, spoken: label + ', ' + detail + ' in bed' }
  }
  if (topic === 'body') {
    const label = value === 0 ? 'Start' : 'Month ' + value
    const comparison = value === 0 ? 'both saplings start at the same height'
      : value < 4 ? 'the left sapling grows faster' : 'the right sapling is catching up'
    return { label, spoken: label + ', ' + comparison }
  }
  return { caption: VISUAL_GUIDES.skin.captions[value] }
}
