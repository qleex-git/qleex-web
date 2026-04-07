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

export interface CollectionData {
  readonly title: string
  readonly desc: string
  readonly count: number
  readonly gradient: string
}
