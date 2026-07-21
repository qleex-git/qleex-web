import { z } from 'zod'

/**
 * Master profile form schema. The display name is the SINGLE SOURCE OF TRUTH for
 * the master's name — saving the profile mirrors it onto the account name
 * (user.name) on the backend, so the sidebar / TopBar all follow it. It is freely
 * editable (no "must contain the registration name" coupling anymore).
 */
export function buildProfileSchema() {
  return z.object({
    displayName: z.string().min(1, 'Введите имя'),
    bio: z.string().optional(),
    city: z.string().min(1, 'Выберите город'),
    // Optional on its own — at-home/выезд masters satisfy "location" with a service radius
    // instead of a street address. The cross-field .refine() below requires one of the two
    // (mirrors the backend hasLocation()), so this isn't a free pass.
    address: z.string().max(500).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    geoSource: z.enum(['MANUAL', 'BROWSER', 'GEOCODER', 'IMPORT']).optional(),
    fiasId: z.string().max(64).optional(),
    kladrId: z.string().max(32).optional(),
    // Arrival details (apartment / entrance / floor / intercom) for at-home
    // masters. Free-form map; each value ≤200 chars (backend re-validates).
    accessNotes: z.record(z.string(), z.string().max(200)).optional(),
    // At-home travel radius (km). 0 = no at-home service (turn off).
    serviceRadiusKm: z.union([
      z.number().int().min(0, 'Минимум 0').max(200, 'Максимум 200 км'),
      z.nan().transform(() => undefined),
    ]).optional(),
    avatarUrl: z.string().url('Некорректный URL').optional().or(z.literal('')),
    cancellationWindowHours: z.union([
      z.number().int().min(0, 'Минимум 0').max(168, 'Максимум 168'),
      z.nan().transform(() => undefined),
    ]).optional(),
    socialInstagram: z.string().max(100).optional().or(z.literal('')),
    socialTiktok: z.string().max(100).optional().or(z.literal('')),
    socialVk: z.string().max(100).optional().or(z.literal('')),
    socialTelegram: z.string().max(100).optional().or(z.literal('')),
    website: z.string().max(500).optional().or(z.literal('')),
    workingSince: z.union([z.number().int().min(1950).max(new Date().getFullYear()), z.nan().transform(() => undefined)]).optional(),
    tags: z.array(z.string()).optional(),
    minAdvanceMinutes: z.union([z.number().int().min(0).max(10080), z.nan().transform(() => undefined)]).optional(),
    maxAdvanceDays: z.union([z.number().int().min(1).max(365), z.nan().transform(() => undefined)]).optional(),
    // «Шаг записи» is not part of this form any more — it is edited on
    // /master/schedule through the targeted PUT /app/masters/me/slot-step.
    // Keeping a field here would let this full-replace form write a second,
    // competing copy of the same value.
  }).refine(
    // Bookable masters need a location: a street address OR a travel radius (выезд). Require at
    // least one so an at-home master with only a radius can save (the backend allows this).
    (d) => (d.address?.trim().length ?? 0) > 0 || (d.serviceRadiusKm ?? 0) > 0,
    { message: 'Укажите адрес или включите выезд (радиус ≥ 1 км)', path: ['address'] },
  )
}

export type ProfileFormData = z.infer<ReturnType<typeof buildProfileSchema>>
