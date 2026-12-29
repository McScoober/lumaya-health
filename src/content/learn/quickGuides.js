// General education only. Opening a question never creates a tracking entry.
const cycleSource = {
  label: 'Office on Women’s Health',
  url: 'https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle',
}
const askingSource = {
  label: 'Nemours KidsHealth',
  url: 'https://www.nemours.org/kidshealth/teens/articles/talk-doctor.html',
}

export const QUICK_GUIDES = [
  {
    id: 'skin',
    title: 'My skin',
    article: 'acne-hair-hormones',
    questions: [
      {
        title: 'Why do I get breakouts?',
        answer: 'Oil and dead skin cells can block a tiny opening in your skin called a pore.',
        more: 'During puberty, hormones can make your skin produce more oil. That’s one reason you might get spots even when you wash your face regularly.',
        source: { label: 'MedlinePlus', url: 'https://medlineplus.gov/ency/article/000873.htm' },
      },
      {
        title: 'What can I try when I break out?',
        answer: 'Wash gently with your fingertips. Scrubbing or picking at spots can irritate your skin.',
        more: 'If you’re trying a new acne product, give it time to work. Switching products every few days can make irritation worse.',
        source: { label: 'American Academy of Dermatology', url: 'https://www.aad.org/public/diseases/acne/skin-care/tips' },
      },
      {
        title: 'When should I ask for help?',
        answer: 'Talk to a doctor or nurse if spots hurt, leave scars or affect how you feel about yourself.',
        more: 'You could say, “I keep getting painful spots and I’m worried they’ll leave marks. What are my options?”',
        source: { label: 'NHS', url: 'https://www.nhs.uk/conditions/acne/' },
      },
    ],
  },
  {
    id: 'periods',
    title: 'My period',
    article: 'your-cycle',
    questions: [
      {
        title: 'How do I count my cycle?',
        answer: 'The first day of your period is day 1. Count up to and including the day before your next period starts.',
        more: 'If your period starts on May 2 and the next one starts on June 3, that cycle was 32 days long. June 3 is day 1 of the next cycle.',
        source: cycleSource,
      },
      {
        title: 'Why does the date keep changing?',
        answer: 'Your cycle can vary from month to month, especially in the first few years after your first period.',
        more: 'Even a 28-day cycle lands on different dates because most months are longer than 28 days. Calendar estimates can help you plan, but the actual date can change.',
        source: cycleSource,
      },
      {
        title: 'What if I miss school because of it?',
        answer: 'If pain or bleeding keeps you out of school or activities, tell a doctor or nurse. They can help.',
        more: 'A specific example can help you explain it. Try “I had to leave class twice this month because of cramps. What could help?”',
        source: cycleSource,
      },
    ],
  },
  {
    id: 'tiredness',
    title: 'Feeling tired',
    article: 'sleep-and-pain',
    questions: [
      {
        title: 'How much sleep do teens need?',
        answer: 'For ages 13 to 18, the usual recommendation is 8 to 10 hours of sleep in 24 hours.',
        more: 'For example, sleeping from 10 pm to 7 am gives you 9 hours. How rested you feel when you wake up matters too.',
        source: { label: 'NIH · Sleep needs', url: 'https://www.nhlbi.nih.gov/health/sleep/how-much-sleep' },
      },
      {
        title: 'What could I try tonight?',
        answer: 'Pick one small change, like dimming bright screens or reading a few pages before bed.',
        more: 'If you can, make your room a little darker, cooler or quieter. Going to bed and waking up at similar times each day can also help.',
        source: { label: 'NIH · Sleep habits', url: 'https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits' },
      },
      {
        title: 'What if I’m still tired after sleeping?',
        answer: 'If tiredness gets in the way of your day or lasts for weeks without a clear reason, talk to a doctor or nurse.',
        more: 'You can describe when you feel tired, how long it’s been happening and what it makes harder, like staying awake in class.',
        source: { label: 'NHS', url: 'https://www.nhs.uk/symptoms/tiredness-and-fatigue/' },
      },
    ],
  },
  {
    id: 'body',
    title: 'Body changes',
    article: 'talking-to-your-doctor',
    questions: [
      {
        title: 'Why are my friends changing before me?',
        answer: 'Puberty starts at different ages. Two friends the same age can be at different stages.',
        more: 'Your friends’ timelines can’t tell you when a change will happen for you. If the timing worries you, you can ask a doctor or nurse about it.',
        source: { label: 'NIH · Puberty', url: 'https://www.nichd.nih.gov/health/topics/puberty/conditioninfo' },
      },
      {
        title: 'What changes might I notice?',
        answer: 'You might grow taller, get spots or see new hair under your arms or around your genitals.',
        more: 'Breast development and starting a period are also part of puberty for many people. These changes can happen at different times.',
        source: { label: 'NIH · Signs of puberty', url: 'https://www.nichd.nih.gov/health/topics/puberty/conditioninfo/symptoms' },
      },
      {
        title: 'Do I have to track every change?',
        answer: 'No. You can read these guides without logging anything.',
        more: 'If you want to remember something for a visit, a few words about what changed and when you noticed it can be enough.',
        source: askingSource,
      },
      {
        title: 'What if I’m embarrassed to ask?',
        answer: 'Try “I’ve noticed a change in my body. Can I ask you about it in private?”',
        more: 'If saying it out loud feels hard, you could write the question down and show it to a doctor, nurse or adult you trust.',
        source: askingSource,
      },
    ],
  },
]
