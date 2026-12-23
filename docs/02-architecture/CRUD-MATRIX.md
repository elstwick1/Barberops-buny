# CRUD & Permission Matrix

C=create, R=read, U=update, D=delete. Hard delete of attendance/financial records is not allowed in normal operations.

| Resource | Capster | Owner | Founder |
|---|---|---|---|
| Own profile | R | R | R |
| Other user profiles | — | R (shop scoped) | R |
| Own attendance | C/R | R | R |
| Other attendance | — | R/review (shop scoped) | R/review |
| Attendance evidence | Own limited view by policy | R (shop scoped) | R |
| Service records | C/R own if enabled | C/R/correct | C/R/correct |
| Own commission | R | R | R |
| Shop revenue reports | — | R | R |
| Shop settings/rates | — | U if delegated | C/R/U |
| Member roster | — | C/R/U (no Founder grant) | C/R/U |
| Role assignments | — | Capster/Owner scope only if approved | C/R/U |
| Audit log | — | R shop scoped | R |
| Global settings | — | — | C/R/U |

## Rules
- Capster is restricted to own records; client-supplied user ID cannot widen scope.
- Owner is scoped to assigned shop.
- Founder is global but remains audited.
- Owner cannot grant Founder or change global security settings.
- Delete is replaced by deactivate, void, or correction.
- Permission checks run on every Worker API request.
- Every privileged mutation writes an audit event.
