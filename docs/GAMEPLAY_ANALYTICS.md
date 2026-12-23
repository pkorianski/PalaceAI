# Optional Palace gameplay analytics

## Scope and player choice

PostHog React Native 5.x sends only explicit app/game/guide events. Collection is disabled in Expo Go/development, web previews, and builds without configuration. iOS release builds ask once after the studio intro: **Help make Palace better** / **Share gameplay data** / **Not now**. Existing installs migrate to analytics off until the player agrees. Settings can change the choice. Declining doesn't affect play or progress. No PostHogProvider autocapture, replay plugin, recordings, person profiles, ad identifier, names, emails, card data, or arbitrary save objects are used. GeoIP enrichment and optional flags/surveys/error capture are disabled. PostHog still processes network connection information to serve requests.

| Event | Trigger | Properties |
| --- | --- | --- |
| app_opened | Opted-in cold launch or foreground | App/build and OS versions added by SDK |
| game_started | Human confirms palace selection | mode, rival_id/tier for Tour |
| game_finished | Result saving succeeds | mode, won, turns, pickups, burns |
| game_left | Player confirms leaving an unfinished game | mode, phase, resumable |
| tour_series_finished | A newly settled series completes | mode, rival_id, tier, won |
| guide_started / guide_completed | Setup guide or Learn Palace | guide |

`game_left` is not emitted on backgrounding, crashes, or force-quitting. Saved Tour returns are resumable; do not label them abandoned games. Restoring a Tour does not create another game start. Closing a completed game does not create a quit event. Guides count at most once per visit/round. Round receipts suppress retries and duplicate effects in memory and in a bounded persisted receipt list. A retry of PostHog's queued request retains its SDK event UUID. Analytics is best effort, not an accounting system.

## Volume and free tier

- Two gameplay events per completed round, one extra per completed Tour series, plus sparse app/guide/explicit-exit events. Never track moves, card taps, rendering or each screen.
- At most one app-open event per 30 minutes, persisted across launches.
- At most **200 events per installation per UTC day**, serialized and persisted before capture. Corrupt/unavailable budget storage drops telemetry rather than gameplay. The last 256 deduplication receipts persist across dates/relaunches.
- SDK queue is capped at 100 events, with bounded retries/timeouts; offline play remains available. Offline queues may be dropped, including when the player opts out. Revocation stops new capture, clears the queue and resets the analytics ID; already in-flight requests or received events cannot be recalled.
- PostHog Free currently includes 1 million analytics events/month and caps usage without a card. Keep this project on **Free, without a payment card**. The device cap is not a global project quota. For 100 single-device testers the upper bound is roughly 620,000 events in a 31-day month; additional devices/users increase it. Disable any unrelated capture sources. Review project usage at 80% of the allowance; provider-side free capping is the final spending safeguard.
- Daily caps and opt-in selection bias analytics. Interpret completion counts and returning-install counts as approximate, particularly near date boundaries and for power players. Never treat these as total App Store users.

## Configure the next build

Existing project: `@pkorianski/palace-card-game`, EAS ID `4e112dcb-c32e-42f9-bd23-6cecf7d912ac`. US ingestion host is fixed to `https://us.i.posthog.com`.

From the signed-in owner's project directory, run:

```sh
npx --yes eas-cli@latest env:create --environment production --name EXPO_PUBLIC_POSTHOG_TOKEN --visibility plaintext
```

Paste the public `phc_` project token privately into the CLI prompt. Do not use a `phx_` personal API key or commit credentials. EAS inlines this public ingestion token into the application; it does not grant access to read analytics. Production builds check for it via `eas-build-post-install` and fail with a clear message if absent. Local `.env` files and simulator credentials are excluded from git and build uploads. `.env.example` is a blank template.

## Store disclosures before distribution

The app manifest declares Device ID and Product Interaction for Analytics, linked via the random app identifier, with tracking false. This is a conservative draft for the owner to confirm in App Store Connect against the actual shipped archive and current Apple definitions. Do not retain the old **Data Not Collected** answer for analytics-enabled builds. Update the public/in-app policy from `lib/release-content.ts` using `npm run website:build`. Settings exposes the current analytics identifier for data-deletion requests. Local reset preserves the analytics preference and daily budget; uninstall removes local data but does not delete received PostHog events. The policy explains support requests and retention. The owner must handle any remote deletion request through PostHog; no administrative API key is embedded in the app.

## Dashboard recipe and verification

Create **Palace beta** in PostHog with these insights after connecting project access. No dashboard or insight is created merely by installing the SDK.

1. Daily unique installations: `app_opened`, unique users, daily. This is a random-install identifier, not verified people.
2. Mode popularity: `game_started`, total count, breakdown `mode`.
3. Completed and left games: trend lines `game_started`, `game_finished`, `game_left`, breakdown `mode`. Compare counts with date-boundary/resume/cap caveats above.
4. Win rate: `game_finished` filtered `won=true` divided by all `game_finished`; separate by mode. For rival/tier difficulty use `tour_series_finished` breakdown `rival_id`/`tier` and `won`.
5. Returning installations: retention from `app_opened` to `app_opened`, days 1 and 7.
6. Guides: `guide_started` and `guide_completed`, breakdown `guide`.

After the new TestFlight build is installed, accept the prompt, play Quick Play and Tour, and look in Activity for the allowlisted events. Decline or disable sharing and confirm no new events; previously sent events remain. Reopen and rapidly background/foreground to check throttling, retry result saves to check deduplication, and play offline. Confirm the release archive has the declared privacy data categories. Unit tests cover gating, schema filtering, safe failure, preference migration, daily caps, relaunches, throttling and duplicate receipts; native SDK/network behavior still needs this signed-device verification.

References: [React Native setup](https://posthog.com/docs/libraries/react-native), [pricing](https://posthog.com/pricing), [PostHog privacy](https://posthog.com/privacy), [Apple privacy details](https://developer.apple.com/app-store/app-privacy-details/).

## Dependency security follow-up

The analytics change initially inherited `domutils` and `plist` advisories from existing SVG/Expo dependencies. Scoped overrides now select `react-native-svg -> css-select 7.0.0 -> domutils 4.1.0` and `simple-plist -> plist 5.0.1`. Overriding domutils alone was rejected because css-select 5's built-in adapter expects exports removed in domutils 4. The matched selector update preserves the default select-all API and is checked with both a standard DOM and the actual installed React Native SVG XML adapter.

The plist override retains simple-plist's parse/stringify/read/write interfaces used by Xcode. Version 5 returns Uint8Array rather than Buffer for XML data values; the consumer check verifies byte contents, XML escaping, dates, booleans, arrays and dictionaries, plus binary round-trips. Palace's generated Info.plist and PrivacyInfo.xcprivacy use the supported dictionary/array/string/boolean forms. CI generates the native iOS configuration and bundles the web application; iOS Hermes export is also checked locally. The native signed archive still needs its normal TestFlight verification. Audit thresholds are unchanged and no advisories are suppressed.
