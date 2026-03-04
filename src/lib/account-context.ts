export const ACCOUNT_CONTEXTS = ['CLIENT', 'MASTER'] as const
export type AccountContext = (typeof ACCOUNT_CONTEXTS)[number]
