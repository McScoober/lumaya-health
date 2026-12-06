function normalizedEmails(value = '') {
  return String(value)
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

function hasFeatureFlag(search = '') {
  const flags = new URLSearchParams(search).get('ff')?.split(',') || []
  return flags.includes('test_profiles')
}

export function accountCanUseFounderProfiles(user, options = {}) {
  if (!user || user.is_anonymous === true || !user.email) return false

  if (user.app_metadata?.maisie_test_profiles === true) return true

  const allowedEmails = normalizedEmails(options.allowedEmails)
  if (allowedEmails.includes(user.email.trim().toLowerCase())) return true

  return options.dev === true && hasFeatureFlag(options.search)
}
