// Public ingestion configuration belongs in EAS, not in source or a private API key.
if (process.env.EAS_BUILD_PROFILE === "production") {
  if (!/^phc_[A-Za-z0-9]+$/.test(process.env.EXPO_PUBLIC_POSTHOG_TOKEN || "")) {
    console.error("Production analytics needs EXPO_PUBLIC_POSTHOG_TOKEN in the EAS production environment. Use the public phc_ project token, not a personal API key.");
    process.exitCode = 1;
  }
}
