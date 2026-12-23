/**
 * Geofence distance (Haversine) — computed locally, no map API key required.
 * NOTE: GPS can be spoofed. Distance is a supporting signal, never proof of identity.
 * Geofence enforcement stays OFF until shop coordinates + radius are verified.
 */

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

export type GeofenceResult = 'disabled' | 'inside' | 'outside' | 'unknown'

export function evaluateGeofence(
  shop: { latitude: number | null; longitude: number | null; geofence_radius_m: number | null; geofence_enabled: number | boolean },
  lat: number | null,
  lng: number | null
): { result: GeofenceResult; distance: number | null } {
  if (!shop.geofence_enabled) return { result: 'disabled', distance: null }
  if (shop.latitude == null || shop.longitude == null || shop.geofence_radius_m == null) {
    return { result: 'unknown', distance: null }
  }
  if (lat == null || lng == null) return { result: 'unknown', distance: null }
  const distance = haversineMeters(shop.latitude, shop.longitude, lat, lng)
  return { result: distance <= shop.geofence_radius_m ? 'inside' : 'outside', distance }
}
