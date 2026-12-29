const dailyFields = [
  'mood', 'vibe', 'symptoms', 'pain', 'impact', 'painTiming', 'reliefAttempted',
  'reliefReceived', 'bleedingExperience', 'bleedingDuration', 'energy', 'sleepHours',
  'rested', 'movement', 'fuel', 'bleeding', 'medicineTaken', 'medicineRelief',
  'moodItems', 'functionalImpact', 'safetyConcern',
]

// Keep old partial entries visible in the editor, calendar and cycle review.
export function hasDailyAnswers(log) {
  return Boolean(log && (log.checkinCompleted === true || dailyFields.some((key) => log[key] !== undefined)))
}

export function dailyLogConfirmation({ vibeLabel, symptoms = [], pain = null }) {
  const parts = []
  if (vibeLabel) parts.push(`feeling ${vibeLabel.toLowerCase()}`)
  if (typeof pain === 'number') parts.push(`pain ${pain}/10`)
  if (symptoms.length) parts.push(`${symptoms.length} symptom${symptoms.length === 1 ? '' : 's'}`)
  else if (typeof pain === 'number') parts.push('no other symptoms')
  return parts.join(' · ')
}
