'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { cn } from '@/lib/utils'
import {
  User, Phone, Star, Clock, ShieldAlert, MessageCircle, AlertTriangle,
  Check, UserCheck, CircleCheck, CircleX, Sparkles,
} from 'lucide-react'
import { type CalendarBlock, type BookingStatus, formatBlockTime } from './calendar-utils'

/* ── Segment config ─────────────────────────────────────────────────── */

const SEGMENT_CONFIG: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  NEW: { label: 'Новый клиент', className: 'bg-blue-50 text-blue-600 border-blue-200', icon: Sparkles },
  RETURNING: { label: 'Повторный', className: 'bg-emerald-50 text-emerald-600 border-emerald-200', icon: UserCheck },
  LOYAL: { label: 'Постоянный', className: 'bg-amber-50 text-amber-700 border-amber-200', icon: Star },
  LAPSED: { label: 'Давно не был', className: 'bg-orange-50 text-orange-600 border-orange-200', icon: Clock },
}

const STATUS_CONFIG: Record<BookingStatus, { label: string; className: string }> = {
  PENDING: { label: 'Ожидает подтверждения', className: 'bg-amber-50 text-amber-700' },
  CONFIRMED: { label: 'Подтверждена', className: 'bg-emerald-50 text-emerald-700' },
  CLIENT_ARRIVED: { label: 'Клиент на месте', className: 'bg-primary/10 text-primary' },
  COMPLETED: { label: 'Завершена', className: 'bg-gray-100 text-gray-600' },
  CANCELLED: { label: 'Отменена', className: 'bg-red-50 text-red-600' },
  NO_SHOW: { label: 'Неявка', className: 'bg-gray-100 text-gray-500' },
}

/* ── Props ──────────────────────────────────────────────────────────── */

interface CalendarBlockPreviewProps {
  block: CalendarBlock
  onConfirm?: () => void
  onArrive?: () => void
  onComplete?: () => void
  onNoShow?: () => void
  onOpenDetail: () => void
}

/* ── Component ──────────────────────────────────────────────────────── */

export function CalendarBlockPreview({
  block,
  onConfirm,
  onArrive,
  onComplete,
  onNoShow,
  onOpenDetail,
}: CalendarBlockPreviewProps) {
  const timeStr = formatBlockTime(block.startsAt)
  const endStr = formatBlockTime(block.endsAt)
  const durationMin = Math.round((block.endsAt.getTime() - block.startsAt.getTime()) / 60_000)
  const statusCfg = STATUS_CONFIG[block.status]
  const segmentCfg = block.clientSegment ? SEGMENT_CONFIG[block.clientSegment] : null

  const isActive = block.status === 'PENDING' || block.status === 'CONFIRMED' || block.status === 'CLIENT_ARRIVED'

  return (
    <div className="w-[300px] rounded-xl border border-border-rest bg-white shadow-xl overflow-hidden">

      {/* ── Header: status + time ── */}
      <div className={cn('px-3.5 py-2 flex items-center justify-between', statusCfg.className)}>
        <span className="text-[11px] font-bold">{statusCfg.label}</span>
        <span className="text-[11px] font-semibold tabular-nums">{timeStr}–{endStr} · {durationMin} мин</span>
      </div>

      {/* ── Client info ── */}
      <div className="px-3.5 py-3 space-y-2.5">
        <div className="flex items-start gap-2.5">
          {/* Avatar */}
          {block.clientAvatarUrl ? (
            <img src={block.clientAvatarUrl} alt="" className="h-9 w-9 rounded-full object-cover shrink-0" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-tinted shrink-0">
              <User size={16} className="text-text-muted" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-bold text-foreground truncate">
              {block.clientName ?? 'Клиент'}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              {block.clientMaskedPhone && (
                <span className="flex items-center gap-1 text-[11px] text-text-muted">
                  <Phone size={10} className="shrink-0" />
                  {block.clientMaskedPhone}
                </span>
              )}
              {block.clientCompletedBookings != null && block.clientCompletedBookings > 0 && (
                <span className="text-[11px] text-text-muted">
                  {block.clientCompletedBookings} визит{pluralVisits(block.clientCompletedBookings)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Segment + Risk badges */}
        <div className="flex flex-wrap gap-1.5">
          {segmentCfg && (
            <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold', segmentCfg.className)}>
              <segmentCfg.icon size={10} />
              {segmentCfg.label}
            </span>
          )}
          {block.riskLevel === 'HIGH' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600">
              <ShieldAlert size={10} />
              Высокий риск
            </span>
          )}
          {block.riskLevel === 'MEDIUM' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
              <ShieldAlert size={10} />
              Средний риск
            </span>
          )}
          {(block.unreadChatCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600">
              <MessageCircle size={10} />
              {block.unreadChatCount} сообщ.
            </span>
          )}
          {block.clientAlert && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
              <AlertTriangle size={10} />
              Заметка
            </span>
          )}
        </div>

        {/* Service + price */}
        <div className="flex items-center justify-between rounded-lg bg-surface-tinted/60 px-2.5 py-2">
          <span className="text-[12px] font-semibold text-foreground truncate">{block.serviceTitle}</span>
          {block.price != null && (
            <span className="text-[12px] font-bold text-foreground shrink-0 ml-2">
              {block.price.toLocaleString('ru-RU')} ₽
            </span>
          )}
        </div>

        {/* Last visit notes preview */}
        {block.lastVisitNotes && (
          <div className="rounded-lg border border-border-rest/60 px-2.5 py-1.5">
            <p className="text-[10px] font-semibold text-text-muted mb-0.5">Заметка к прошлому визиту</p>
            <p className="text-[11px] text-text-secondary line-clamp-2">{block.lastVisitNotes}</p>
          </div>
        )}

        {/* Client note */}
        {block.clientNote && !block.lastVisitNotes && (
          <div className="rounded-lg border border-border-rest/60 px-2.5 py-1.5">
            <p className="text-[10px] font-semibold text-text-muted mb-0.5">Заметка о клиенте</p>
            <p className="text-[11px] text-text-secondary line-clamp-2">{block.clientNote}</p>
          </div>
        )}
      </div>

      {/* ── Quick actions ── */}
      {isActive && (
        <div className="border-t border-border-rest/60 px-2.5 py-2 flex gap-1.5">
          {block.status === 'PENDING' && onConfirm && (
            <QuickActionBtn icon={Check} label="Подтвердить" onClick={onConfirm} variant="success" />
          )}
          {block.status === 'CONFIRMED' && onArrive && (
            <QuickActionBtn icon={UserCheck} label="Пришёл" onClick={onArrive} variant="primary" />
          )}
          {block.status === 'CLIENT_ARRIVED' && onComplete && (
            <QuickActionBtn icon={CircleCheck} label="Завершить" onClick={onComplete} variant="success" />
          )}
          {(block.status === 'CONFIRMED' || block.status === 'CLIENT_ARRIVED') && onNoShow && (
            <QuickActionBtn icon={CircleX} label="Неявка" onClick={onNoShow} variant="danger" />
          )}
          <button
            onClick={onOpenDetail}
            className="flex-1 rounded-lg bg-surface-tinted px-3 py-1.5 text-[11px] font-semibold text-text-secondary transition-colors hover:bg-surface-tinted/80 hover:text-foreground"
          >
            Подробнее
          </button>
        </div>
      )}

      {/* Inactive — just "Details" */}
      {!isActive && (
        <div className="border-t border-border-rest/60 px-2.5 py-2">
          <button
            onClick={onOpenDetail}
            className="w-full rounded-lg bg-surface-tinted px-3 py-1.5 text-[11px] font-semibold text-text-secondary transition-colors hover:bg-surface-tinted/80 hover:text-foreground"
          >
            Подробнее
          </button>
        </div>
      )}
    </div>
  )
}

/* ── Quick action button ───────────────────────────────────────────── */

function QuickActionBtn({
  icon: Icon,
  label,
  onClick,
  variant,
}: {
  icon: React.ElementType
  label: string
  onClick: () => void
  variant: 'success' | 'primary' | 'danger'
}) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className={cn(
        'flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]',
        variant === 'success' && 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
        variant === 'primary' && 'bg-primary/10 text-primary hover:bg-primary/15',
        variant === 'danger' && 'bg-red-50 text-red-600 hover:bg-red-100',
      )}
    >
      <Icon size={12} />
      {label}
    </button>
  )
}

/* ── Helpers ────────────────────────────────────────────────────────── */

function pluralVisits(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 14) return 'ов'
  if (mod10 === 1) return ''
  if (mod10 >= 2 && mod10 <= 4) return 'а'
  return 'ов'
}
