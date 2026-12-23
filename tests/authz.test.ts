import { describe, it, expect } from 'vitest'
import {
  isOwnerOf,
  isCapsterOf,
  belongsToShop,
  requireFounder,
  requireOwnerOrFounder,
  requireCapsterOrOwner,
} from '../src/lib/auth'
import { HttpError, type AuthContext } from '../src/lib/types'

function ctx(partial: Partial<AuthContext>): AuthContext {
  return {
    user: {
      id: 'u1', clerk_user_id: 'c1', email_normalized: 'a@example.com', display_name: null,
      status: 'active', created_at: '', updated_at: '',
    },
    roles: [],
    isFounder: false,
    ownedShopIds: [],
    capsterShopIds: [],
    memberShopIds: [],
    visibleShopIds: [],
    ...partial,
  }
}

const founder = ctx({ isFounder: true, visibleShopIds: ['s1', 's2'] })
const owner = ctx({ ownedShopIds: ['s1'], memberShopIds: ['s1'], visibleShopIds: ['s1'] })
const capster = ctx({ capsterShopIds: ['s1'], memberShopIds: ['s1'], visibleShopIds: ['s1'] })

describe('authorization helpers', () => {
  it('founder is global', () => {
    expect(isOwnerOf(founder, 's2')).toBe(true)
    expect(belongsToShop(founder, 'anything')).toBe(true)
  })

  it('owner is shop-scoped, cannot touch another shop', () => {
    expect(isOwnerOf(owner, 's1')).toBe(true)
    expect(isOwnerOf(owner, 's2')).toBe(false)
    expect(() => requireOwnerOrFounder(owner, 's2')).toThrow(HttpError)
  })

  it('capster is not owner and cannot access owner-only actions', () => {
    expect(isOwnerOf(capster, 's1')).toBe(false)
    expect(isCapsterOf(capster, 's1')).toBe(true)
    expect(() => requireOwnerOrFounder(capster, 's1')).toThrow(HttpError)
    expect(() => requireCapsterOrOwner(capster, 's1')).not.toThrow()
  })

  it('only founder passes requireFounder (owner cannot grant founder / global config)', () => {
    expect(() => requireFounder(founder)).not.toThrow()
    expect(() => requireFounder(owner)).toThrow(HttpError)
    expect(() => requireFounder(capster)).toThrow(HttpError)
  })

  it('uninvited user (no roles, no memberships) is not a member of any shop', () => {
    const none = ctx({})
    expect(belongsToShop(none, 's1')).toBe(false)
  })
})
