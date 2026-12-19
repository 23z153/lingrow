# Feed Pagination

Unchanged protocol (preserved exactly): cursor = server FeedSession id; batch 10; prefetch when `activeIndex ≥ items.length − 3`; single in-flight `loadMorePromise`; sequence-token stale rejection (now plus AbortController cancellation on destroy); append-unique by `_id`; cumulative 60:40 server-side with honest depletion + stranded-remainder fill; zero-item page ends pagination defensively.

Backend changes this pass: none to protocol. Performance-only: compound index `{status, language, pipelineStatus, publishedAt}` on `discovervideos` supporting the exact feed candidate query (status=APPROVED, language, pipelineStatus≠ELIGIBLE, sort publishedAt desc, pool limit 600 lean). No eligibility/permission/allocation logic altered; `isVideoEligibleForStudentFeed` untouched.

Verified: live API drain 134 unique (limit=50 pages), browser continuous append (10→53 loaded in-session), duplicate-request guard intact (single-flight + abort on teardown), exhausted state “You're all caught up” (prior walk), retry states preserved.
