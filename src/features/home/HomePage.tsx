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

export default function HomePage() {
  const scrollY = useScrollY()
  const router = useRouter()

  // Auth
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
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
    const matchedCity = cityList.find((c) => c.name === searchCity)
    if (matchedCity) params.set('city', matchedCity.id)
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
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes c3FadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes c3Shimmer {
          0% { background-position: 200% 50%; }
          100% { background-position: -200% 50%; }
        }
        @keyframes c3Float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
      `}} />

      <div
        className="relative min-h-screen bg-surface-base text-foreground"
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

        <CtaBannerSection />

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
