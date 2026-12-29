export const ROUTE_CARE_REVIEW = Object.freeze({
  sourceVerifiedAt: '2026-10-18',
  clinicalReview: 'pending',
  legalReview: 'pending',
})

export const HEALTH_811 = Object.freeze({
  title: 'Health811',
  summary: 'Free nurse advice, 24/7',
  sourceUrl: 'https://health811.ontario.ca/static/guest/home',
})

export const ONTARIO_CARE_OPTIONS = Object.freeze([
  {
    id: 'walk-in',
    title: 'Walk-in clinic',
    text: 'For non-urgent care if you can’t see your usual provider. Call ahead to check hours and bring your health card.',
    sourceLabel: 'Ontario clinic guide',
    sourceUrl: 'https://www.ontario.ca/page/walk-clinics',
    related: 'services',
  },
  {
    id: 'primary-care',
    title: 'Family doctor or nurse practitioner',
    text: 'For follow-ups or referrals, contact your regular clinic. If you don’t have one, Health Care Connect can help you look.',
    sourceLabel: 'Primary care options',
    sourceUrl: 'https://www.ontario.ca/page/your-health',
    related: 'health-care-connect',
    guideLabel: 'Primary care',
    facts: [
      ['Who can I see?', 'A family doctor or nurse practitioner can help with ongoing concerns and follow-ups.'],
      ['How do I start?', 'Contact your clinic to book a visit. Bring the questions you want to ask.'],
    ],
    question: 'Can we talk about what’s changed and whether I need a referral?',
  },
  {
    id: 'health-care-connect',
    title: 'Health Care Connect',
    text: 'This Ontario program helps you look for a family doctor or nurse practitioner accepting patients. Finding a match can take time.',
    sourceLabel: 'How to register',
    sourceUrl: 'https://www.ontario.ca/page/health-care-connect-find-family-doctor-or-nurse-practitioner',
    related: 'primary-care',
    guideLabel: 'Find a provider',
    facts: [
      ['What does it do?', 'A care connector looks for a primary care provider accepting patients near you.'],
      ['Getting started', 'Check eligibility and have your Ontario health card ready. A match can take time.'],
    ],
    question: 'Can you help me check if I can register and what happens while I wait?',
  },
  {
    id: 'sexual-health',
    title: 'Sexual health clinic',
    text: 'You don’t need a referral or a health card. Check which services the clinic offers and whether you need to book.',
    sourceLabel: 'Ontario clinic guide',
    sourceUrl: 'https://www.ontario.ca/page/sexual-health-clinics',
    related: 'services',
  },
  {
    id: 'youth-mental-health',
    title: 'Youth mental health support',
    text: 'Ontario lists counselling and Youth Wellness Hubs. You can ask how to connect and what will stay private.',
    sourceLabel: 'Youth services',
    sourceUrl: 'https://www.ontario.ca/page/mental-health-services-children-and-youth',
    related: 'services',
  },
])

export const OHIP_NOTE = Object.freeze({
  title: 'OHIP coverage',
  facts: [
    ['What is OHIP?', 'Ontario’s health insurance plan covers many medically necessary visits for people who qualify.'],
    ['Before you book', 'Ask which services are covered and whether anything costs extra.'],
  ],
  question: 'Is this visit covered by OHIP? Is there anything I might have to pay for?',
  sourceLabel: 'What OHIP covers',
  sourceUrl: 'https://www.ontario.ca/page/what-ohip-covers',
})

export const URGENT_CARE_OPTIONS = Object.freeze([
  {
    title: 'If there is immediate danger',
    text: 'Call 911 or go to the nearest emergency department.',
    sourceLabel: 'Ontario emergency guidance',
    sourceUrl: 'https://www.ontario.ca/page/getting-settled-ontario',
  },
  {
    title: 'If you are unsure where to go',
    text: 'Call 811 to speak with a registered nurse for free, confidential health advice and help finding services.',
    sourceLabel: 'Ontario Health811',
    sourceUrl: 'https://www.ontario.ca/page/your-health',
  },
])
