import { z } from 'zod'

/** Lowercase + collapse internal whitespace so "  Анна   Иванова " matches "анна иванова". */
function normalizeForNameMatch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * True if `displayName` contains `registrationName` (case-insensitive,
 * whitespace-normalised). Always true when there is no registration name —
 * nothing to require. Shared by the form schema and the onboarding wizard so
 * both surfaces enforce the rule identically (and it mirrors the backend).
 */
export function displayNameContainsRegistrationName(
  displayName: string,
  registrationName?: string | null,
): boolean {
  const regName = registrationName?.trim()
  if (!regName) return true
  return normalizeForNameMatch(displayName).includes(normalizeForNameMatch(regName))
}

/**
 * Master profile form schema. The display name must CONTAIN the user's
 * registration name (the one shown in the app header) — mirrors the backend
 * rule in MasterProfileService.validateDisplayNameContainsRegistrationName.
 * Case-insensitive, whitespace-normalised. Skipped when there is no
 * registration name (phone/email-only accounts) — nothing to require.
 *
 * Built as a function so the registration name (from the auth store) can be
 * injected per-render; the refine attaches its issue to the `displayName`
 * field path.
 */
export function buildProfileSchema(registrationName?: string | null) {
  const regName = registrationName?.trim()
  return z.object({
    displayName: z
      .string()
      .min(1, 'Введите имя')
      .superRefine((val, ctx) => {
        if (!displayNameContainsRegistrationName(val, regName)) {
          ctx.addIssue({
            code: 'custom',
            message: `Имя должно содержать ваше имя из регистрации: «${regName}»`,
          })
        }
      }),
    bio: z.string().optional(),
    city: z.string().min(1, 'Выберите город'),
    address: z.string().min(1, 'Укажите адрес').max(500),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    geoSource: z.enum(['MANUAL', 'BROWSER', 'GEOCODER', 'IMPORT']).optional(),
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
  })
}

export type ProfileFormData = z.infer<ReturnType<typeof buildProfileSchema>>
