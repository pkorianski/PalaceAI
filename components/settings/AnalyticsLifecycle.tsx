import { useEffect } from "react";
import { AppState } from "react-native";
import { usePreferences } from "./PreferencesProvider";
import { setGameplayAnalyticsEnabled, trackGameplay } from "@/lib/analytics";

export function AnalyticsLifecycle() {
  const { ready, preferences } = usePreferences();
  useEffect(() => {
    let active = true;
    void setGameplayAnalyticsEnabled(ready && preferences.analyticsChoice && preferences.analytics).then(() => {
      if (active && AppState.currentState === "active") trackGameplay({ name: "app_opened" });
    });
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") trackGameplay({ name: "app_opened" });
    });
    return () => { active = false; subscription.remove(); void setGameplayAnalyticsEnabled(false); };
  }, [ready, preferences.analyticsChoice, preferences.analytics]);
  return null;
}
