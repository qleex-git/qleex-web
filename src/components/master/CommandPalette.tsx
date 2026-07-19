'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import {
  Search, LayoutDashboard, Calendar, CalendarDays, MessageSquare, Users, UserRoundCheck,
  Clock, UsersRound, Briefcase, Package, Boxes, ImageIcon, TrendingUp, Coins,
  Activity, PiggyBank, Wallet, Sparkles, Bell, User, CornerDownLeft, Star, CalendarSync,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { mastersApi } from '@/lib/api'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { cn } from '@/lib/utils'
import { isInventoryEnabled, isTaxEnabled, isDemandEnabled, isFinanceEnabled, isCalendarSyncEnabled } from '@/lib/features'
import { showPackagesUi, showPayoutUi } from '@/lib/payment-visibility'
import { isPaymentsEnabled } from '@/lib/payments-enabled'

/** Window event a sidebar/header trigger can dispatch to open the palette (keeps the two decoupled). */
export const COMMAND_PALETTE_EVENT = 'qleex:command-palette'

interface Command {
  id: string
  label: string
  /** Extra search keywords (RU + EN aliases) so e.g. "stock" finds «Инвентарь». */
  hint?: string
  icon: React.ElementType
  href: string
  visible?: () => boolean
}

// Curated jump-targets, mirroring MasterSidebar's destinations + the same visibility flags.
// Salon-only entries are gated on profileType so individual masters don't see dead links.
function buildCommands(isSalon: boolean): Command[] {
  const raw: Array<Command | false> = [
    { id: 'dashboard', label: 'Дашборд', hint: 'главная home', icon: LayoutDashboard, href: '/dashboard' },
    { id: 'calendar', label: 'Календарь', hint: 'сегодня день today', icon: Calendar, href: '/calendar' },
    { id: 'bookings', label: 'Записи', hint: 'брони bookings', icon: CalendarDays, href: '/bookings' },
    { id: 'chats', label: 'Чаты', hint: 'сообщения messages', icon: MessageSquare, href: '/chats' },
    { id: 'clients', label: 'Клиенты', hint: 'crm база clients', icon: Users, href: '/clients' },
    { id: 'winback', label: 'Возврат клиентов', hint: 'win-back удержание', icon: UserRoundCheck, href: '/win-back' },
    !isSalon && { id: 'schedule', label: 'Расписание', hint: 'график часы schedule', icon: Clock, href: '/schedule' },
    !isSalon && { id: 'calendar-sync', label: 'Синхронизация календаря', hint: 'calendar sync синхронизация icloud yandex caldav внешний', icon: CalendarSync, href: '/calendar-sync', visible: isCalendarSyncEnabled },
    isSalon && { id: 'salon', label: 'Мастера', hint: 'команда staff salon', icon: UsersRound, href: '/salon' },
    isSalon && { id: 'teamchat', label: 'Чат команды', hint: 'team chat', icon: MessageSquare, href: '/team-chat' },
    { id: 'services', label: 'Услуги', hint: 'services прайс', icon: Briefcase, href: '/services' },
    { id: 'packages', label: 'Пакеты', hint: 'абонементы packages', icon: Package, href: '/packages', visible: showPackagesUi },
    { id: 'inventory', label: 'Инвентарь', hint: 'склад stock', icon: Boxes, href: '/inventory', visible: isInventoryEnabled },
    !isSalon && { id: 'portfolio', label: 'Портфолио', hint: 'фото работы portfolio', icon: ImageIcon, href: '/portfolio' },
    { id: 'reviews', label: 'Отзывы', hint: 'reviews оценки рейтинг ответы отзыв', icon: Star, href: '/reviews' },
    { id: 'analytics', label: 'Аналитика', hint: 'статистика analytics', icon: TrendingUp, href: '/analytics' },
    { id: 'finance', label: 'Финансы', hint: 'pnl расходы касса finance', icon: Coins, href: '/finance', visible: isFinanceEnabled },
    { id: 'demand', label: 'Карта спроса', hint: 'demand heatmap спрос', icon: Activity, href: '/demand', visible: isDemandEnabled },
    { id: 'tax', label: 'Налоги', hint: 'налог tax копилка', icon: PiggyBank, href: '/tax', visible: () => isTaxEnabled() && isPaymentsEnabled() },
    { id: 'payouts', label: 'Выплаты', hint: 'payouts вывод', icon: Wallet, href: '/payouts', visible: showPayoutUi },
    { id: 'promote', label: 'Продвижение', hint: 'promote реклама ссылка qr', icon: Sparkles, href: '/promote' },
    { id: 'notifications', label: 'Уведомления', hint: 'notifications', icon: Bell, href: '/notifications' },
    { id: 'profile', label: 'Профиль', hint: 'profile настройки settings', icon: User, href: '/profile' },
  ]
  return (raw.filter(Boolean) as Command[]).filter((c) => !c.visible || c.visible())
}

export function CommandPalette() {
  const router = useRouter()
  const ctx = useHostContext()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const openRef = useRef(false)
  useEffect(() => { openRef.current = open })

  // Profile only needed to tell individual vs salon apart; fetch lazily (cached by the sidebar).
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    enabled: open,
  })

  const commands = useMemo(() => buildCommands(profile?.profileType === 'SALON_OWNER'), [profile?.profileType])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.hint?.toLowerCase().includes(q))
  }, [commands, query])

  // Single entry point so ⌘K, the sidebar event and Radix (Esc/overlay) all reset state on open.
  // Reset lives here (an event/callback path), not in an effect, to avoid cascading-render setState.
  const changeOpen = useCallback((next: boolean) => {
    setOpen(next)
    if (next) { setQuery(''); setActiveIndex(0) }
  }, [])

  // ⌘K / Ctrl+K toggles; a dispatched COMMAND_PALETTE_EVENT opens (sidebar trigger).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        changeOpen(!openRef.current)
      }
    }
    function onOpenEvent() { changeOpen(true) }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener(COMMAND_PALETTE_EVENT, onOpenEvent)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(COMMAND_PALETTE_EVENT, onOpenEvent)
    }
  }, [changeOpen])

  // Keep the active row scrolled into view (DOM side-effect only — no setState).
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const run = useCallback((cmd: Command | undefined) => {
    if (!cmd) return
    setOpen(false)
    router.push(toCtxPath('master', cmd.href, ctx))
  }, [router, ctx])

  function onInputKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => Math.min(filtered.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(filtered[activeIndex]) }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent showCloseButton={false} className="top-[12%] max-w-[34rem] translate-y-0 gap-0 p-0 sm:max-w-[34rem]">
        <DialogTitle className="sr-only">Быстрый переход</DialogTitle>

        <div className="flex items-center gap-2.5 border-b border-rest px-4">
          <Search size={17} className="shrink-0 text-muted-foreground" aria-hidden />
          {/* Radix Dialog auto-focuses the first focusable element on open — that's this input. */}
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0) }}
            onKeyDown={onInputKeyDown}
            placeholder="Куда перейти?"
            aria-label="Поиск по разделам"
            className="h-12 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div ref={listRef} className="max-h-[min(60svh,22rem)] overflow-y-auto p-1.5" role="listbox" aria-label="Разделы">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-muted-foreground">Ничего не найдено</p>
          ) : (
            filtered.map((cmd, i) => {
              const Icon = cmd.icon
              const active = i === activeIndex
              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-active={active}
                  onMouseMove={() => setActiveIndex(i)}
                  onClick={() => run(cmd)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors',
                    active ? 'bg-primary text-white' : 'text-foreground hover:bg-surface-tinted',
                  )}
                >
                  <Icon size={17} className={cn('shrink-0', active ? 'text-white' : 'text-muted-foreground')} aria-hidden />
                  <span className="flex-1 font-medium">{cmd.label}</span>
                  {active && <CornerDownLeft size={14} className="shrink-0 opacity-80" aria-hidden />}
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-rest px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ выбрать</span>
          <span>↵ открыть</span>
          <span>esc закрыть</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
