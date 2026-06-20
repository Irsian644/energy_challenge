/** Dynamic Expo config — SDK 54, App Store Expo Go compatible. */
const appJson = require('./app.json')

/** @type {import('expo/config').ExpoConfig} */
module.exports = () => ({
  ...appJson.expo,
  plugins: [
    ...(appJson.expo.plugins ?? []),
    [
      'expo-build-properties',
      {
        android: { usesCleartextTraffic: true },
      },
    ],
  ],
  extra: {
    ...(appJson.expo.extra ?? {}),
    apiUrl: process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') || appJson.expo.extra?.apiUrl || '',
  },
})
