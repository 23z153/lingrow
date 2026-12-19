# Video Validation & Moderation — Discover Realm

## Explicit Statuses
`PENDING`, `APPROVED`, `REJECTED`, `NEEDS_REVIEW`, `UNAVAILABLE`, `EXPIRED`.

## Independent Checks (`videoValidationService.js`)
1. `source_permission` — `VideoPermission.permissionVerified === true`
2. `playback_authorization` — `VideoPermission.embedAllowed === true`
3. `license_expiration` — neither `video.expiresAt` nor `permission.licenseExpiresAt` is in the past
4. `short_form_eligibility` — requires explicit verification method (`youtube_shorts_probe_and_dimensions`, `lingrow_studio_vertical_asset`, etc.). Title containing `"Shorts"` or duration `< 4 min` alone is **never** accepted as proof.
5. `duration` — within `[5s, 180s]`
6. `orientation` — `isVertical === true`
7. `language` — English (`en*`)
8. `availability` — provider availability check passed
9. `duplicate_detection` — unique `(sourceType, externalId)`
10. `content_and_age_suitability` — safety & age check
11. `classification_confidence` — `< 0.65` routes to `NEEDS_REVIEW`
