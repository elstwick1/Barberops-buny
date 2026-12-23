# Provider & API Register

Status: **Required**, **Native**, **Optional**, or **Not needed now**. No provider is considered connected merely because it appears here.

| Capability | Provider/API | Status | Cost posture | Decision |
|---|---|---|---|---|
| Google sign-in/session | Clerk + Google OAuth | Required | Check current plan/limits | Use existing Clerk; no second auth provider |
| API runtime | Cloudflare Workers | Required | Free-tier-first; verify current limits | Main API/authz boundary |
| Database | Cloudflare D1 | Required | Free-tier-first; verify current limits | Operational source of truth |
| Photo storage | Cloudflare R2 | Required if selfie retained | Free-tier-first; verify current limits | Private bucket only |
| GPS | Browser Geolocation API | Native | No external API fee | Permission-based capture |
| Camera/selfie | MediaDevices/getUserMedia | Native | No external API fee | Live camera capture |
| Cryptography | Web Crypto API | Native | No external API fee | Standard crypto primitives only |
| QR generation | Local JS library such as qrcode | Optional | Runs locally | Add only if QR workflow approved |
| QR scanning | ZXing Browser | Optional | Open source; camera permission | Add only if QR needed |
| Geofence distance | Haversine calculation | Native code | No external API | Requires verified coordinates |
| Map display | Google Maps link / OpenStreetMap | Optional | Avoid API key for basic use | Current Maps shortlink is reference |
| Bot protection | Cloudflare Turnstile | Optional | Check plan/limits | Defer unless abuse appears |
| Error monitoring | Sentry or equivalent | Optional | Check free tier/data handling | Defer until operational need |
| Web research/extraction | Firecrawl / Tavily | Not needed now | Quotas/paid use may apply | No runtime need for barber attendance/POS |
| Creative AI | Adobe Firefly (if this is what “Firefly” means) | Not needed now | Credit/plan terms apply | Not required to build/run app |
| “Clara” | Clarify if user meant Clerk | Unresolved label | — | Auth provider in this design is Clerk |
| Payment gateway | Midtrans/Xendit/etc. | Not needed now | Transaction fees/compliance | MVP records services, not payments |
| Face recognition/liveness | Commercial biometric SDK | Not needed now | Likely paid and sensitive | No biometric matching in MVP |
| SMS/WhatsApp OTP | Messaging vendor | Not needed now | Usually metered | Google OAuth sufficient initially |

## Provider governance
Before adding a provider, record need, exact product/API, data sent, pricing/free limits, key storage, privacy terms, fallback, lock-in, and removal plan. Paid plans, credits, and metered usage require explicit approval.

## Secrets
Secrets belong in Cloudflare Worker secrets/provider dashboards. Never commit .env, OAuth client secrets, Clerk secret keys, R2 credentials, or API tokens. Frontend receives only public identifiers. Rotate compromised credentials.

## Notes
GPS/camera require HTTPS and user permission. GPS can be spoofed and does not prove identity. Selfie evidence is not biometric verification.
