# Phase 10B Verification Matrix — what each permitted mechanism actually proves

| Mechanism | Key needed | Duration | Embeddable / availability | Orientation | Channel trust | Official Shorts flag | Used for |
|---|---|---|---|---|---|---|---|
| YouTube channel Atom/RSS feed | No | ✗ | ✗ (listing only) | ✗ | ✓ (feed is per-channel) | ✗ | Discovery + dedupe only → `UNKNOWN_DURATION` quarantine |
| YouTube Data API v3 `videos.list` | Yes (opt-in) | ✓ ISO-8601 `contentDetails.duration` | ✓ `status.embeddable`, `privacyStatus`, `uploadStatus` | ◐ `player.embedWidth/Height` | ✓ `snippet.channelId` vs registry | ✗ (no such field exists) | A/B classification below |
| YouTube IFrame Player API (browser) | No | ✓ client-side after load | ✓ error codes 100/101/150/152 | ◐ player size ≠ asset aspect | ✗ | ✗ | Playback + error UX only; never used to publish |
| LinGrow/Institution owned upload | No | ✓ file metadata at ingest | ✓ owned asset | ✓ verified 9:16 at ingest | ✓ own catalogue | N/A (not YouTube) | `VERIFIED_SHORT` |

## Classification rules (`classifyYouTubeEvidence`)

| Evidence bundle | Status | Strict feed |
|---|---|---|
| trusted channel + vertical dims + duration ≤180s + public + embeddable | `VERIFIED_YOUTUBE_SHORT` | ✅ |
| duration ≤180s + public + embeddable, but channel untrusted **or** vertical unconfirmed | `VERIFIED_SHORT_FORM_LEARNING_VIDEO` | ✅ (honestly labelled; not claimed as a Short) |
| duration >180s | `NOT_SHORT_FORM` | ❌ |
| duration missing/0 | `UNKNOWN_DURATION` | ❌ (also excluded in experimental mode) |
| embeddable ≠ true, or privacy ≠ public, or not found | `UNAVAILABLE` | ❌ |

**Honesty note:** the Data API exposes no `isShort` field. `VERIFIED_YOUTUBE_SHORT` therefore means "meets LinGrow's verification standard from official API evidence" (trusted source + authoritative duration + vertical player dimensions + embeddable/public), documented as such in code (`youtubeVerificationService.js`) — not a YouTube-issued certification. Anything weaker is `VERIFIED_SHORT_FORM_LEARNING_VIDEO` or quarantined.
