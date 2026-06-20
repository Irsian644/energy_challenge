/**
 * Runtime configuration — Expo extra + safe defaults (no process.env on Hermes).
 */
function buildEnv(): { API_URL: string; OPENAI_API_KEY: string } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Constants = require('expo-constants').default as {
      expoConfig?: { extra?: Record<string, string | undefined> }
    }
    const extra = Constants?.expoConfig?.extra ?? {}
    return {
      API_URL: (extra.apiUrl ?? 'http://localhost:8000').replace(/\/+$/, ''),
      OPENAI_API_KEY: extra.openaiApiKey ?? '',
    }
  } catch {
    return { API_URL: 'http://localhost:8000', OPENAI_API_KEY: '' }
  }
}

export const ENV = buildEnv()
