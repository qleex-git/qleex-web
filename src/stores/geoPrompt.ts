import { create } from 'zustand'

/**
 * Cross-component coordination for the two city asks so they never stack:
 *
 *  - {@link LocationAutoPrompt} — the GPS *priming card* (precise, opt-in,
 *    home/catalog only, once per user).
 *  - {@link CityConfirmBanner} — the passive IP *confirm plate* ("Ваш город —
 *    Москва?"), shown whenever the city is still unconfirmed.
 *
 * Both are bottom-anchored; showing them together would be a jarring double
 * ask. While the GPS card is armed/open (`gpsAskActive === true`) the confirm
 * plate stays hidden. When the GPS card resolves (grant / deny / dismiss /
 * unmount) it releases the flag and the plate takes over as the fallback if
 * the city is still unconfirmed.
 *
 * Module-level store (no provider) because both components mount at the app
 * root under the same tree.
 */
interface GeoPromptState {
  gpsAskActive: boolean
  setGpsAskActive: (active: boolean) => void
}

export const useGeoPromptStore = create<GeoPromptState>((set) => ({
  gpsAskActive: false,
  setGpsAskActive: (active) => set({ gpsAskActive: active }),
}))
