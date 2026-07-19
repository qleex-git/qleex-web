import type { LucideIcon } from 'lucide-react'
import { Check, X, PauseCircle, PlayCircle, Ban, Unlock, ShieldBan, ShieldX, ShieldCheck } from 'lucide-react'
import { adminApi } from './admin-api'
import { canChangeUserStatus, canModerateMasters } from './permissions'
import type { MasterModerationStatus } from '@/types/admin'

// ─── Shared moderation-action catalog ────────────────────────────────────────
//
// ONE source of truth for every moderation / account action an operator can take
// on a person (client or master), consumed by ModerationActionMenu from every
// panel (users list, moderation queue, user-detail hub). Pure + state-driven:
// given a subject snapshot it returns exactly the actions that are BOTH permitted
// for the actor and valid for the subject's current state — nothing else. Each
// action carries the per-action booking-impact copy the UI must surface before
// the operator confirms.

export type ModerationActionSeverity = 'positive' | 'neutral' | 'warning' | 'danger'
export type ModerationActionGroup = 'moderation' | 'account'

export interface ModerationActionCategory {
  value: string
  label: string
}

/** A snapshot of the person being moderated + the acting operator's role. */
export interface ModerationSubject {
  /** Subject's role (CLIENT / MASTER / staff). Moderation actions only apply to MASTER. */
  role: string
  /** Subject's account status (UserStatus): ACTIVE / SUSPENDED / BANNED / … */
  accountStatus: string
  /** Master moderation status — only meaningful for MASTER subjects. */
  moderationStatus?: MasterModerationStatus | null
  /** True when the operator is acting on their own account (blocks self-ban). */
  isSelf: boolean
  /** Acting operator's role — drives the permission gates. */
  perms: string
}

export interface ModerationAction {
  id: string
  group: ModerationActionGroup
  label: string
  icon: LucideIcon
  severity: ModerationActionSeverity
  requiresReason: boolean
  /** Closed-enum categories for the ReasonDialog select (reject / block / pause). */
  categories?: ModerationActionCategory[]
  /** RU copy describing the consequence for bookings — shown before confirm. */
  bookingImpact: string
  permitted: boolean
  /**
   * Executes the action via adminApi. `id` is the MASTER-profile id for
   * `moderation`-group actions and the USER id for `account`-group actions —
   * the caller (ModerationActionMenu) selects the correct id by group. `reason`
   * / `category` come from the ReasonDialog for reason-required actions; the
   * positive one-click actions that still need a server reason fall back to a
   * sensible default.
   */
  run: (id: string, reason?: string, category?: string) => Promise<void>
}

// Closed rejection/pause/block taxonomy — mirrors the backend
// ModerationRejectionCategory enum. Single source (was previously inlined in the
// moderation page; keep it here so the menu and the queue never drift).
export const REJECTION_CATEGORIES: ModerationActionCategory[] = [
  { value: 'PHOTO_QUALITY', label: 'Качество фото' },
  { value: 'STOCK_OR_NOT_OWN_PHOTO', label: 'Чужие/стоковые фото' },
  { value: 'CONTACT_INFO_IN_PROFILE', label: 'Контакты в профиле' },
  { value: 'INCOMPLETE_PROFILE', label: 'Неполный профиль' },
  { value: 'WRONG_CATEGORY', label: 'Неверная категория' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Недопустимый контент' },
  { value: 'PROHIBITED_OR_UNLICENSED_SERVICE', label: 'Запрещённая/нелицензир. услуга' },
  { value: 'SUSPECTED_FRAUD', label: 'Подозрение на мошенничество' },
  { value: 'OTHER', label: 'Другое' },
]

// Default audit reasons for the positive one-click actions whose backend
// endpoint still requires a reason (unblock / reactivate). The operator is not
// asked for one — the impact of a restore is self-evident — but the audit chain
// must never receive a blank note.
const UNBLOCK_DEFAULT_REASON = 'Разблокировка администратором'
const REACTIVATE_DEFAULT_REASON = 'Восстановление доступа администратором'

const SEVERITY_RANK: Record<ModerationActionSeverity, number> = {
  positive: 0,
  neutral: 1,
  warning: 2,
  danger: 3,
}
const GROUP_RANK: Record<ModerationActionGroup, number> = {
  moderation: 0,
  account: 1,
}

/**
 * Returns the ordered, filtered set of actions available for `subject`.
 * Ordering: positive → warning → danger, moderation group before account group.
 */
export function getModerationActions(subject: ModerationSubject): ModerationAction[] {
  const { role, accountStatus, moderationStatus, isSelf, perms } = subject

  // Moderation actions only apply to a MASTER (staff / CLIENT get account only).
  const canModeration = role === 'MASTER' && canModerateMasters(perms)
  const canAccount = canChangeUserStatus(perms)

  const accountImpact =
    role === 'MASTER'
      ? 'Будущие брони мастера отменяются, клиенты уведомляются. Мастер теряет доступ.'
      : 'Будущие брони клиента отменяются, мастера уведомляются. Клиент теряет доступ.'

  const candidates: (ModerationAction & { valid: boolean })[] = [
    // ── Moderation · positive ───────────────────────────────────────────────
    {
      id: 'approve', group: 'moderation', label: 'Одобрить', icon: Check,
      severity: 'positive', requiresReason: false,
      bookingImpact: 'Профиль публикуется в каталоге.',
      permitted: canModeration, valid: moderationStatus === 'PENDING',
      run: async (id) => { await adminApi.approveMaster(id) },
    },
    {
      id: 'unpause', group: 'moderation', label: 'Снять с паузы', icon: PlayCircle,
      severity: 'positive', requiresReason: false,
      bookingImpact: 'Профиль снова виден в каталоге. Приём новых записей возобновлён.',
      permitted: canModeration, valid: moderationStatus === 'PAUSED',
      run: async (id) => { await adminApi.unpauseMaster(id) },
    },
    {
      id: 'unblock', group: 'moderation', label: 'Разблокировать', icon: Unlock,
      severity: 'positive', requiresReason: false,
      bookingImpact: 'Профиль восстановлен. Отменённые ранее брони НЕ восстанавливаются.',
      permitted: canModeration, valid: moderationStatus === 'BLOCKED',
      run: async (id, reason) => { await adminApi.unblockMaster(id, reason || UNBLOCK_DEFAULT_REASON) },
    },
    // ── Account · positive ──────────────────────────────────────────────────
    {
      id: 'reactivate', group: 'account', label: 'Восстановить доступ', icon: ShieldCheck,
      severity: 'positive', requiresReason: false,
      bookingImpact: 'Доступ к аккаунту восстановлен. Ранее отменённые брони НЕ восстанавливаются.',
      permitted: canAccount, valid: accountStatus === 'SUSPENDED' || accountStatus === 'BANNED',
      run: async (id, reason) => { await adminApi.changeStatus(id, 'ACTIVE', reason || REACTIVATE_DEFAULT_REASON) },
    },
    // ── Moderation · warning ────────────────────────────────────────────────
    {
      id: 'pause', group: 'moderation', label: 'Поставить на паузу', icon: PauseCircle,
      severity: 'warning', requiresReason: true, categories: REJECTION_CATEGORIES,
      bookingImpact: 'Профиль скрыт из каталога. Существующие брони сохраняются, новые записи невозможны.',
      permitted: canModeration, valid: moderationStatus === 'APPROVED',
      run: async (id, reason, category) => { await adminApi.pauseMaster(id, { category: category ?? '', note: reason ?? '' }) },
    },
    {
      id: 'reject', group: 'moderation', label: 'Отклонить', icon: X,
      severity: 'warning', requiresReason: true, categories: REJECTION_CATEGORIES,
      bookingImpact: 'Профиль не публикуется. Мастер увидит причину и сможет исправить.',
      permitted: canModeration, valid: moderationStatus === 'PENDING',
      run: async (id, reason, category) => { await adminApi.rejectMaster(id, { category: category ?? '', note: reason ?? '' }) },
    },
    // ── Account · danger ────────────────────────────────────────────────────
    {
      id: 'suspend', group: 'account', label: 'Заблокировать', icon: ShieldBan,
      severity: 'danger', requiresReason: true,
      bookingImpact: accountImpact,
      permitted: canAccount, valid: accountStatus === 'ACTIVE' && !isSelf,
      run: async (id, reason) => { await adminApi.changeStatus(id, 'SUSPENDED', reason ?? '') },
    },
    {
      id: 'ban', group: 'account', label: 'Забанить', icon: ShieldX,
      severity: 'danger', requiresReason: true,
      bookingImpact: `${accountImpact} Блокировка постоянная.`,
      permitted: canAccount, valid: (accountStatus === 'ACTIVE' || accountStatus === 'SUSPENDED') && !isSelf,
      run: async (id, reason) => { await adminApi.changeStatus(id, 'BANNED', reason ?? '') },
    },
    // ── Moderation · danger ─────────────────────────────────────────────────
    {
      id: 'block', group: 'moderation', label: 'Заблокировать профиль', icon: Ban,
      severity: 'danger', requiresReason: true, categories: REJECTION_CATEGORIES,
      bookingImpact: 'Профиль скрыт + все будущие брони отменяются, клиенты уведомляются. Обратимо через разблокировку.',
      permitted: canModeration,
      valid: moderationStatus === 'APPROVED' || moderationStatus === 'PAUSED' || moderationStatus === 'PENDING',
      run: async (id, reason, category) => { await adminApi.blockMaster(id, { category: category ?? '', note: reason ?? '' }) },
    },
  ]

  return candidates
    .filter((a) => a.permitted && a.valid)
    .sort((a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      GROUP_RANK[a.group] - GROUP_RANK[b.group],
    )
}
