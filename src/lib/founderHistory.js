import { FOUNDER_TEST_PROFILES } from '../engine/fixtures/founderTestProfiles.js'

// Names support profiles loaded before the persistent scenario marker was added.
// Authorization is checked separately against the current Supabase account.
export function loadedFounderProfile(state) {
  if (!state?.accountId) return null
  const id = state.profile?.founderTestProfileId
  if (id) return FOUNDER_TEST_PROFILES.find(profile => profile.id === id) || null
  return FOUNDER_TEST_PROFILES.find(profile =>
    state.identity?.name === profile.label.split(',')[0] + ' Test'
  ) || null
}
