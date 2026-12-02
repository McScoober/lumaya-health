export function dailyLogConfirmation({ vibeLabel, symptoms = [], pain = null }) {
  const parts = []
  if (vibeLabel) parts.push(`feeling ${vibeLabel.toLowerCase()}`)
  if (typeof pain === 'number') parts.push(`pain ${pain}/10`)
  parts.push(symptoms.length > 0
    ? `${symptoms.length} symptom${symptoms.length === 1 ? '' : 's'}`
    : typeof pain === 'number' ? 'no other symptoms' : 'no symptoms')
  return parts.join(' · ')
}
