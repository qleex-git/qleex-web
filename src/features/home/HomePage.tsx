'use client'

import { useCallback, useState, type CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { useMastersList } from '@/hooks/useMasters'
import { useCities } from '@/hooks/useCities'
import { useScrollY } from '@/features/home/hooks'
import { SALONS } from '@/features/home/constants'
import { HomeTopBar } from '@/features/home/HomeTopBar'
import { HeroSection } from '@/features/home/sections/HeroSection'
import { SocialProofSection } from '@/features/home/sections/SocialProofSection'
import type { LandingSummary } from '@/lib/api/landing-summary'
import { CategoriesSection } from '@/features/home/sections/CategoriesSection'
import { RecommendedSection } from '@/features/home/sections/RecommendedSection'
import { NewMastersSection } from '@/features/home/sections/NewMastersSection'
import { NearbySection } from '@/features/home/sections/NearbySection'
import { CollectionsSection } from '@/features/home/sections/CollectionsSection'
import { HowItWorksSection } from '@/features/home/sections/HowItWorksSection'
import { CtaBannerSection } from '@/features/home/sections/CtaBannerSection'
import { FaqSection } from '@/features/home/sections/FaqSection'
import { CitySearchSection } from '@/features/home/sections/CitySearchSection'
import { FooterSection } from '@/features/home/sections/FooterSection'

const REC_PER_PAGE = 3
const REC_TOTAL_PAGES = Math.ceil(SALONS.length / REC_PER_PAGE)

export default function HomePage({ socialProof = null }: { socialProof?: LandingSummary | null }) {
  const scrollY = useScrollY()
  const router = useRouter()

  // Auth — gated on `hydrated` to suppress SSR/CSR markup divergence.
  // Zustand persist starts unhydrated → isAuthenticated=false on the server;
  // after rehydrate on the client, a returning user flips to true and any
  // auth-conditional markup would change shape mid-hydration (React 19
  // hydration error). Pass the AND-gated value down so children don't each
  // have to re-derive the guard.
  const isAuthenticatedRaw = useAuthStore((s) => s.isAuthenticated)
  const hydrated = useAuthStore((s) => s.hydrated)
  const isAuthenticated = hydrated && isAuthenticatedRaw
  const openAuth = useAuthSheetStore((s) => s.openAuth)

  // Card pagination (page index per section)
  const [recPage, setRecPage] = useState(0)

  // Search state
  const [searchService, setSearchService] = useState('')
  const [searchCity, setSearchCity] = useState('')

  // Cities
  const { selectedCity, setCity } = useCityStore()
  const { data: cities } = useCities()
  const cityList = cities && cities.length > 0 ? cities : FALLBACK_CITIES

  // New masters
  const { data: newMasters, isLoading: mastersLoading } = useMastersList({ sort: 'NEWEST' })

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams()
    if (searchService) params.set('q', searchService)
    // slug, не id — все остальные продьюсеры ссылок на каталог (чипы категорий,
    // популярные услуги) пишут slug, и парсер /masters резолвит именно его.
    const matchedCity = cityList.find((c) => c.name === searchCity)
    if (matchedCity) params.set('city', matchedCity.slug)
    const query = params.toString()
    router.push(query ? `/masters?${query}` : '/masters')
  }, [searchService, searchCity, cityList, router])

  const fadeIn = useCallback((delay: number): CSSProperties => ({
    animation: `c3FadeIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) ${delay}s both`,
  }), [])

  const handleLogin = useCallback(() => {
    openAuth({ registrationContext: 'CLIENT' })
  }, [openAuth])

  const handleCreateProfile = useCallback(() => {
    openAuth({ registrationContext: 'MASTER' })
  }, [openAuth])

  return (
    <>
      {/* Top-chrome gradient backdrop — sits behind the transparent
          HomeTopBar and the TopBannerStack so the topmost strip blends
          with the HeroSection's `var(--wash-1)` start instead of showing a
          white `bg-surface-base` gap. Height is exactly `topbar-h +
          banner-stack-h` so it disappears the moment the banner is
          dismissed. Fixed positioning keeps it pinned during scroll;
          z-0 sits below the banner (z-[45]) and HomeTopBar (z-50).
          pointer-events-none so it never intercepts clicks. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-0"
        style={{
          height: 'calc(var(--topbar-h, 3.5rem) + var(--banner-stack-h, 0px))',
          background: 'var(--ambient-hero), var(--wash-1)',
        }}
      />
      <div
        className="relative min-h-dvh bg-surface-base text-foreground"
      >
        <HomeTopBar
          scrollY={scrollY}
          isAuthenticated={isAuthenticated}
          onLogin={handleLogin}
          onCreateProfile={handleCreateProfile}
        />

        <HeroSection
          isAuthenticated={isAuthenticated}
          searchService={searchService}
          searchCity={searchCity}
          onSearchServiceChange={setSearchService}
          onSearchCityChange={setSearchCity}
          onSearch={handleSearch}
          fadeIn={fadeIn}
        />

        {/* Real aggregate counters, fetched server-side in app/page.tsx. Each chip has a
            volume floor and disappears below it; the strip disappears when none clears. */}
        <SocialProofSection summary={socialProof} />

        <CategoriesSection />

        {/* Phase 7 — location-aware discovery. Silent when user hasn't
            granted geolocation AND has no HOME saved address. */}
        <NearbySection />

        <RecommendedSection
          page={recPage}
          onPageChange={setRecPage}
          totalPages={REC_TOTAL_PAGES}
        />

        <NewMastersSection
          masters={newMasters?.slice(0, 3) ?? []}
          mastersLoading={mastersLoading}
          selectedCityId={selectedCity.id}
        />

        <CollectionsSection />

        <HowItWorksSection />

        {/* One CTA slot, two mutually exclusive occupants: master acquisition for
            anonymous visitors, the referral invite for signed-in ones. */}
        <CtaBannerSection isAuthenticated={isAuthenticated} />

        <FaqSection />

        <CitySearchSection
          selectedCity={selectedCity}
          onCitySelect={setCity}
        />

        <FooterSection />
      </div>
    </>
  )
}
