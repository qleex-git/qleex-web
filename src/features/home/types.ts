export interface SalonData {
  readonly name: string
  readonly rating: number
  readonly reviews: number
  readonly category: string
  readonly city: string
  readonly gradient: string
}

export interface FaqItem {
  readonly q: string
  readonly a: string
}

export interface StepData {
  readonly number: string
  readonly title: string
  readonly desc: string
}

export interface CategoryData {
  readonly label: string
  readonly icon: string
}

export interface CollectionFilter {
  readonly category?: 'HAIR' | 'NAILS' | 'MAKEUP' | 'BROWS_LASHES' | 'MASSAGE' | 'SKINCARE' | 'HAIR_REMOVAL' | 'OTHER'
  readonly q?: string
  readonly sort?: 'DEFAULT' | 'RATING' | 'POPULAR' | 'NEWEST' | 'DISTANCE'
}

export interface CollectionData {
  readonly title: string
  readonly desc: string
  readonly filter: CollectionFilter
  readonly gradient: string
}
