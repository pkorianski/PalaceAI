import PostHog from "posthog-react-native";
import { Platform } from "react-native";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ANALYTICS_BUDGET_KEY, createBudgetedSender, createEventRecorder } from "./analytics-model";

const token = process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
export const analyticsConfigured = !!token && !__DEV__ && Platform.OS === "ios";
let client: PostHog | undefined;
let consent = false;
let work = Promise.resolve();
const names = new Set(["app_opened", "game_started", "game_finished", "game_left", "tour_series_finished", "guide_started", "guide_completed"]);
const limitedSend = createBudgetedSender({
  load: () => AsyncStorage.getItem(ANALYTICS_BUDGET_KEY),
  save: value => AsyncStorage.setItem(ANALYTICS_BUDGET_KEY, value),
  send: (name, properties) => {
    const { $insert_id: receipt, ...payload } = properties;
    // This is a local deduplication receipt, not a PostHog server API option.
    void receipt;
    client?.capture(name, payload);
  },
  enabled: () => consent,
  now: Date.now,
});
const recorder = createEventRecorder((name, properties) => { void limitedSend(name, properties); });
export const trackGameplay = recorder.record;
export async function getGameplayAnalyticsId(): Promise<string | undefined> {
  await work;
  return consent ? client?.getDistinctId() : undefined;
}

/** Preference hydration gates SDK creation; nothing is sent before explicit opt-in. */
export function setGameplayAnalyticsEnabled(value: boolean) {
  consent = value && analyticsConfigured;
  recorder.setEnabled(false);
  work = work.catch(() => {}).then(async () => {
    if (!consent) {
      if (client) { await client.optOut(); client.reset(); await client.optOut(); }
      return;
    }
    if (!client) client = new PostHog(token!, {
      host: "https://us.i.posthog.com",
      defaultOptIn: false,
      captureAppLifecycleEvents: false,
      enableSessionReplay: false,
      errorTracking: { autocapture: false },
      disableRemoteFeatureFlags: true,
      preloadFeatureFlags: false,
      sendFeatureFlagEvent: false,
      disableSurveys: true,
      disableGeoip: true,
      personProfiles: "never",
      persistence: "file",
      flushAt: 10,
      maxQueueSize: 100,
      fetchRetryCount: 1,
      requestTimeout: 5000,
      customAppProperties: props => ({
        $app_version: Constants.expoConfig?.version ?? "1.0.0",
        $app_build: Constants.nativeBuildVersion ?? "unknown",
        $os_name: props.$os_name,
        $os_version: props.$os_version,
      }),
      // Defense in depth against future SDK autocapture/config changes.
      before_send: event => consent && names.has(event.event) ? event : null,
    });
    await client.optIn();
    if (consent) recorder.setEnabled(true);
    else await client.optOut();
  }).catch(() => { recorder.setEnabled(false); });
  return work;
}
