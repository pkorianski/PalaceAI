import React from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Action, palette, useReducedMotion } from "@/components/tour/ui";
import { usePreferences } from "./PreferencesProvider";
import { analyticsConfigured } from "@/lib/analytics";

export function AnalyticsConsent({ allowed }: { allowed: boolean }) {
  const { preferences, ready, busy, error, update } = usePreferences();
  const reduced = useReducedMotion();
  const choose = (analytics: boolean) => { void update({ analytics, analyticsChoice: true }); };
  return <Modal visible={allowed && analyticsConfigured && ready && !preferences.analyticsChoice}
    transparent animationType={reduced ? "none" : "fade"} onRequestClose={() => { if (!busy) choose(false); }}>
    <View style={{ flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#00000099" }}>
      <View accessibilityViewIsModal style={{ backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, borderRadius: 24, padding: 24, maxHeight: "85%", maxWidth: 440, width: "100%", alignSelf: "center" }}>
        <ScrollView contentContainerStyle={{ gap: 18 }}>
          <Text accessibilityRole="header" style={{ color: palette.white, fontFamily: "Inter_700Bold", fontSize: 27 }}>Help make Palace better</Text>
          <Text style={{ color: palette.muted, fontSize: 16, lineHeight: 24 }}>Share basic gameplay data, such as modes played and games finished, to help us improve game balance and usability.</Text>
          <Text style={{ color: palette.muted, fontSize: 15, lineHeight: 22 }}>Uses a random app identifier. No names, email addresses or screen recordings. You can change your choice in Settings.</Text>
          {!!error && <Text accessibilityRole="alert" style={{ color: "#FFAAA0" }}>{error}</Text>}
          <Action label="Share gameplay data" disabled={busy} onPress={() => choose(true)} />
          <Action label="Not now" secondary disabled={busy} onPress={() => choose(false)} />
          <Action label="Privacy policy" secondary disabled={busy} onPress={() => { choose(false); router.push("/privacy"); }} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
