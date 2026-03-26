import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Search, Star, Clock } from 'lucide-react'
import { MasterCtaBanner } from '@/components/shared/MasterCtaBanner'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-lg px-4">
      {/* Hero */}
      <section className="pt-8 pb-6">
        <h1 className="text-3xl font-bold font-display leading-tight tracking-tight">
          Запись к мастеру<br />
          <span className="text-primary">за 30 секунд</span>
        </h1>
        <p className="mt-2 text-muted-foreground">
          Найди своего мастера и запишись онлайн без звонков
        </p>
        <Link href="/masters" className="mt-4 block">
          <Button size="lg" className="w-full rounded-2xl text-base font-semibold h-14">
            <Search size={18} className="mr-2" />
            Найти мастера
          </Button>
        </Link>
      </section>

      {/* Features */}
      <section className="grid grid-cols-2 gap-3 pb-6">
        {[
          { icon: Clock, title: 'Мгновенная запись', desc: 'Выбери слот и запишись за секунды' },
          { icon: Star, title: 'Проверенные мастера', desc: 'Реальные отзывы и портфолио' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Icon size={20} className="text-primary" />
            </div>
            <p className="font-semibold text-sm">{title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
          </div>
        ))}
      </section>

      {/* Master CTA */}
      <MasterCtaBanner />
    </div>
  )
}
