import { describe, it, expect } from 'vitest'
import { haversineMeters, evaluateGeofence, isValidCoord } from '../src/lib/geo'

describe('geofence helpers', () => {
  it('haversine distance is ~0 for the same point', () => {
    expect(haversineMeters(-6.2, 106.8, -6.2, 106.8)).toBeLessThan(1)
  })

  it('haversine ~111km per degree latitude', () => {
    const d = haversineMeters(0, 0, 1, 0)
    expect(d).toBeGreaterThan(110000)
    expect(d).toBeLessThan(112000)
  })

  it('geofence disabled → result disabled, no distance', () => {
    const r = evaluateGeofence({ latitude: null, longitude: null, geofence_radius_m: null, geofence_enabled: 0 }, -6.2, 106.8)
    expect(r.result).toBe('disabled')
    expect(r.distance).toBeNull()
  })

  it('geofence enabled → inside / outside', () => {
    const shop = { latitude: -6.2, longitude: 106.8, geofence_radius_m: 100, geofence_enabled: 1 }
    expect(evaluateGeofence(shop, -6.2, 106.8).result).toBe('inside')
    expect(evaluateGeofence(shop, -6.21, 106.8).result).toBe('outside')
  })

  it('geofence enabled but missing coords → unknown', () => {
    const r = evaluateGeofence({ latitude: null, longitude: null, geofence_radius_m: 100, geofence_enabled: 1 }, -6.2, 106.8)
    expect(r.result).toBe('unknown')
  })

  it('validates coordinates', () => {
    expect(isValidCoord(-6.2, 106.8)).toBe(true)
    expect(isValidCoord(999, 106.8)).toBe(false)
    expect(isValidCoord('x', 1)).toBe(false)
  })
})
