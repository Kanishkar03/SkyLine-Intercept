import { expect, it } from 'vitest'
import { decode, initial } from '../../src/persistence/profile'

it('round-trips score, wave, preferences and key assignments', () => {
  const profile = initial()
  profile.best = 24550
  profile.wave = 9
  profile.settings.keys.roll = profile.settings.keys.missile
  profile.settings.keys.missile = 'KeyR'
  profile.settings.shake = false
  profile.settings.effects = 0.18
  expect(decode(JSON.stringify(profile))).toEqual(profile)
})

it('recovers from unreadable data and discards duplicate bindings', () => {
  expect(decode('broken record')).toEqual(initial())
  expect(decode(null)).toEqual(initial())
  const profile = initial()
  profile.best = -1
  profile.settings.engine = 27
  profile.settings.keys.fire = profile.settings.keys.flare
  expect(decode(JSON.stringify(profile))).toEqual(initial())
})
