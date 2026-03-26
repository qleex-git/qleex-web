import Link from 'next/link'
import { Search, ChevronRight, Star, TrendingUp, Award } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MasterCard } from '@/components/shared/MasterCard'
import { MasterCtaBanner } from '@/components/shared/MasterCtaBanner'
import { MasterCardCompact } from '@/components/shared/MasterCardCompact'
import { getHomepageData } from '@/lib/server/homepage'
import { HOMEPAGE_CATEGORIES } from '@/lib/homepage-categories'

export default async function HomePage() {
  const { featured, popular, topRated } = await getHomepageData()

  const hasFeatured = featured.length >= 3
  const hasPopular = popular.length >= 2
  const hasTopRated = topRated.length >= 3

  return (
    <div className="min-h-dvh">
      {/* ═══════════════════════════════════════════════════════
          HERO — Atmospheric search-first entry
          ═══════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden">
        {/* Ambient gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/6 via-background to-accent/4" />
        <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-accent/8 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-48 w-48 rounded-full bg-primary/6 blur-3xl" />

        <div className="relative mx-auto max-w-2xl px-4 pt-8 pb-10 md:pt-16 md:pb-14">
          {/* Brand headline */}
          <div className="text-center mb-6">
            <h1 className="text-3xl md:text-4xl font-bold font-display tracking-tight">
              Найдите своего
              <span className="block text-primary">бьюти-мастера</span>
            </h1>
            <p className="mt-2 text-muted-foreground text-sm md:text-base max-w-sm mx-auto">
              Запись к проверенным мастерам красоты — быстро, без звонков
            </p>
          </div>

          {/* Search bar — the centerpiece */}
          <Link
            href="/masters"
            className="group flex items-center gap-3 mx-auto max-w-lg rounded-2xl border border-border bg-card px-5 py-4 shadow-lg transition-all duration-[--duration-micro] hover:shadow-xl hover:border-ring/30"
          >
            <Search size={20} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors duration-[--duration-micro]" />
            <span className="text-muted-foreground text-sm md:text-base">Мастер, услуга или салон...</span>
            <Button size="sm" className="ml-auto shrink-0 rounded-xl px-4">
              Найти
            </Button>
          </Link>

          {/* Quick stats */}
          <div className="flex items-center justify-center gap-6 mt-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
              Онлайн-запись
            </span>
            <span className="flex items-center gap-1.5">
              <Star size={12} className="text-accent fill-accent" />
              Реальные отзывы
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Проверенные мастера
            </span>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          CATEGORIES — Browse by beauty service type
          ═══════════════════════════════════════════════════════ */}
      <section className="py-6 md:py-8">
        <div className="mx-auto max-w-5xl px-4">
          <div className="flex overflow-x-auto scrollbar-none gap-3 snap-x snap-mandatory pb-2 md:grid md:grid-cols-4 md:overflow-visible md:gap-3">
            {HOMEPAGE_CATEGORIES.map((cat) => {
              const Icon = cat.icon
              return (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className="group flex shrink-0 snap-start flex-col items-center gap-2 rounded-2xl bg-gradient-to-br p-4 w-[100px] md:w-auto md:flex-row md:gap-3 md:p-4 transition-all duration-[--duration-micro] hover:shadow-md hover:-translate-y-0.5"
                  style={{ backgroundImage: `linear-gradient(to bottom right, var(--tw-gradient-stops))` }}
                >
                  <div className={`flex h-12 w-12 md:h-10 md:w-10 items-center justify-center rounded-xl bg-gradient-to-br ${cat.gradient} shrink-0`}>
                    <Icon size={22} className="text-foreground/80" strokeWidth={1.5} />
                  </div>
                  <span className="text-xs md:text-sm font-medium text-center md:text-left leading-tight">
                    {cat.label}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          FEATURED — Editorial picks, horizontal rail
          ═══════════════════════════════════════════════════════ */}
      {hasFeatured && (
        <section className="py-6 md:py-8">
          <div className="mx-auto max-w-5xl px-4">
            <SectionHeader
              icon={<Award size={18} className="text-accent" />}
              title="Рекомендуем"
              subtitle="Выбор редакции"
              href="/masters"
            />
            <div className="flex overflow-x-auto scrollbar-none gap-3 snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0">
              {featured.map((master) => (
                <MasterCardCompact
                  key={master.id}
                  master={master}
                  variant="featured"
                  className="snap-start"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════
          POPULAR — Social proof grid
          ═══════════════════════════════════════════════════════ */}
      {hasPopular && (
        <section className="py-6 md:py-8">
          <div className="mx-auto max-w-5xl px-4">
            <SectionHeader
              icon={<TrendingUp size={18} className="text-primary" />}
              title="Популярные мастера"
              href="/masters?sort=POPULAR"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {popular.map((master, i) => (
                <MasterCard key={master.id} master={master} index={i} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════
          TOP RATED — Quality signal, horizontal rail
          ═══════════════════════════════════════════════════════ */}
      {hasTopRated && (
        <section className="py-6 md:py-8">
          <div className="mx-auto max-w-5xl px-4">
            <SectionHeader
              icon={<Star size={18} className="text-accent fill-accent/50" />}
              title="Лучшие по рейтингу"
              subtitle="4.5+ звёзд"
              href="/masters?sort=RATING"
            />
            <div className="flex overflow-x-auto scrollbar-none gap-3 snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0">
              {topRated.map((master) => (
                <MasterCardCompact
                  key={master.id}
                  master={master}
                  variant="rated"
                  className="snap-start"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════
          EMPTY STATE — When no masters exist yet
          ═══════════════════════════════════════════════════════ */}
      {!hasFeatured && !hasPopular && !hasTopRated && (
        <section className="py-16">
          <div className="mx-auto max-w-lg px-4 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary">
              <Search size={28} className="text-muted-foreground" />
            </div>
            <h2 className="text-lg font-semibold font-display">Скоро здесь появятся мастера</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs mx-auto">
              Мы активно набираем лучших бьюти-специалистов вашего города
            </p>
            <Button asChild className="mt-4 rounded-xl">
              <Link href="/masters">Перейти в каталог</Link>
            </Button>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════
          BECOME A MASTER CTA
          ═══════════════════════════════════════════════════════ */}
      <section className="py-6 md:py-8">
        <div className="mx-auto max-w-5xl px-4">
          <MasterCtaBanner />
        </div>
      </section>
    </div>
  )
}

/* ─── Section Header ──────────────────────────────────────── */

function SectionHeader({
  icon,
  title,
  subtitle,
  href,
}: {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  href?: string
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        {icon}
        <div>
          <h2 className="text-lg font-bold font-display leading-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>
      {href && (
        <Link
          href={href}
          className="flex items-center gap-1 text-sm font-medium text-primary hover:underline shrink-0"
        >
          Все
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  )
}
