# Privacy & Data Retention — Discover Realm

- **Minimal Student Data:** Only `UserInterest` preferences, `VideoInteraction` flags/counts, `LearningProgress`, and `ContentReport` references are stored.
- **Voice Data:** Speech recognition in English Booster uses the browser's `SpeechRecognition` API (`speech.js`); raw audio recordings are not uploaded or stored by Discover.
- **Ephemeral Sessions:** `FeedSession` documents automatically expire after 24 hours via MongoDB TTL index (`expires: 0`).
- **Account Deletion:** All Discover user records reference `User._id` and can be purged by `user: userId` on account deletion.
