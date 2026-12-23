# BarberOps Documentation Index

Dokumen ini adalah sumber acuan proyek. Jika keputusan berubah, perbarui dokumen terkait dan catat perubahan pada ADR.

## Product
- [PRD](01-product/PRD.md) — tujuan, scope, kebutuhan, acceptance criteria.
- [Customer & Staff Journey](01-product/CUSTOMER-STAFF-JOURNEY.md) — perjalanan Owner, Founder, dan Capster.
- [Onboarding & SOP](01-product/ONBOARDING-SOP.md) — undangan akun dan alur harian.

## Architecture & engineering
- [System Architecture](02-architecture/SYSTEM-ARCHITECTURE.md)
- [API Contract](02-architecture/API-CONTRACT.md)
- [CRUD Matrix](02-architecture/CRUD-MATRIX.md)
- [Architecture Decision Records](02-architecture/ADR.md)
- [Data Model](03-data/DATA-MODEL.md)

## Experience, providers, security, delivery
- [UI/UX Specification](04-design/UI-UX-SPEC.md)
- [Provider Register](05-integrations/PROVIDER-REGISTER.md)
- [Security & Privacy](08-security/SECURITY-PRIVACY.md)
- [Roadmap](09-delivery/ROADMAP.md)
- [QA & Test Plan](09-delivery/QA-TEST-PLAN.md)
- [Risks & Open Decisions](09-delivery/RISKS-OPEN-DECISIONS.md)

## Execution
- [Genspark Master System Prompt](10-execution/GENSPARK-MASTER-SYSTEM-PROMPT.md) — instruksi utama untuk mengeksekusi full-stack pada repository ini.

## Reading order
Product → Architecture → Data → UI/UX → Providers → Security → Roadmap → QA → Execution prompt.

## Status convention
- **Proposed**: rancangan, belum disetujui/diimplementasikan.
- **Approved**: keputusan disetujui pemilik proyek.
- **Implemented**: sudah ada di kode dan telah diverifikasi.
- **Verified**: telah diuji dengan bukti yang dapat diperiksa.

Jangan menyebut fitur implemented/verified sebelum pemeriksaan kode dan pengujian nyata.

## Execution artifacts
- [Implementation Status](10-execution/IMPLEMENTATION-STATUS.md) — status per modul (Proposed/Implemented/Verified).
- [Deployment Runbook](10-execution/DEPLOYMENT-RUNBOOK.md) — langkah deploy Cloudflare Pages + secrets.
- [Owner Quick Start](10-execution/OWNER-QUICK-START.md) — panduan harian Owner.
- [Changelog](10-execution/CHANGELOG.md) — riwayat perubahan.
