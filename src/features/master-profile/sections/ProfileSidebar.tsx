'use client'

import type { ReactNode, RefObject } from 'react'
import { ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import { LocationCard } from '@/components/location/LocationCard'
import { locationFromMaster } from '@/lib/location/from-master'
import type { MasterProfile, MasterService } from '@/types/api'

interface ProfileSidebarProps {
  readonly master: MasterProfile
  readonly activeServices: MasterService[]
  readonly selectedService: MasterService | undefined
  readonly bookPrice: number | undefined
  readonly bookBtnRef: RefObject<HTMLButtonElement | null>
  readonly onBook: () => void
  readonly renderScheduleRows: () => ReactNode
  readonly InstagramLogo: (props: { size?: number; className?: string }) => ReactNode
  readonly TikTokLogo: (props: { size?: number; className?: string }) => ReactNode
}

export function ProfileSidebar({
  master,
  activeServices,
  selectedService,
  bookPrice,
  bookBtnRef,
  onBook,
  renderScheduleRows,
  InstagramLogo,
  TikTokLogo,
}: ProfileSidebarProps) {
  const loc = locationFromMaster(master)

  return (
    <aside className="hidden w-[380px] shrink-0 lg:block">
      <div className="sticky top-6 space-y-4">
        <div className="rounded-2xl border border-border-rest bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
          {!selectedService && <p className="text-[13px] text-text-muted">от</p>}
          <p className="text-[28px] font-bold text-foreground">
            {selectedService
              ? `${selectedService.price.toLocaleString('ru-RU')} ₽`
              : bookPrice ? `${bookPrice.toLocaleString('ru-RU')} ₽` : '—'}
          </p>
          {selectedService && (
            <p className="text-[13px] text-text-muted">{selectedService.title}</p>
          )}
          <button
            // Share one ref between mobile/desktop buttons: only the visible one writes.
            // eslint-disable-next-line react-hooks/immutability -- intentional shared ref, non-active viewport skips write
            ref={(el) => { if (el && window.innerWidth >= 1024) (bookBtnRef as React.MutableRefObject<HTMLButtonElement | null>).current = el }}
            data-testid="master-profile-book-btn-desktop"
            className={cn(
              'mt-4 w-full rounded-2xl py-3.5 text-[15px] font-bold text-white transition-all duration-300',
              'bg-primary shadow-[0_4px_16px_rgba(var(--raw-violet-rgb),0.25)]',
              'hover:scale-[1.02] active:scale-[0.98]',
              'disabled:cursor-not-allowed disabled:opacity-50',
            )}
            onClick={onBook}
            disabled={activeServices.length === 0}
          >
            Записаться
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-text-muted">
            <ShieldCheck size={13} className="text-primary/60" />
            {master.cancellationWindowHours === 0 ? 'Бесплатная отмена в любое время' : `Бесплатная отмена за ${master.cancellationWindowHours} ч`}
          </p>
        </div>

        <div className="rounded-2xl border border-border-rest bg-white p-5">
          <h3 className="font-display text-[15px] font-semibold text-foreground">Расписание</h3>
          <div className="mt-3 space-y-0.5">
            {renderScheduleRows()}
          </div>
        </div>

        {(master.socialInstagram || master.socialTiktok) && (
          <div className="rounded-2xl border border-border-rest bg-white p-5">
            <h3 className="text-[13px] font-medium text-text-muted">Социальные сети</h3>
            <div className="mt-3 flex gap-2">
              {master.socialInstagram && (
                <a href={instagramUrl(master.socialInstagram)} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border-rest px-4 py-2 text-[13px] text-text-deep transition-colors hover:border-[#E4405F]/30 hover:text-[#E4405F]">
                  <InstagramLogo size={16} /> Instagram
                </a>
              )}
              {master.socialTiktok && (
                <a href={tiktokUrl(master.socialTiktok)} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border-rest px-4 py-2 text-[13px] text-text-deep transition-colors hover:border-foreground/30 hover:text-foreground">
                  <TikTokLogo size={16} /> TikTok
                </a>
              )}
            </div>
          </div>
        )}

        {loc && (
          <LocationCard
            location={loc}
            context="master_profile_edit"
            entityType="master"
            entityId={master.id}
          />
        )}
      </div>
    </aside>
  )
}
