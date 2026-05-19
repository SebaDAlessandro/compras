export type MealType = 'desayuno' | 'almuerzo' | 'merienda' | 'cena'

export type PurchaseCategory =
  | 'Verdulería'
  | 'Carnicería'
  | 'Almacén'
  | 'Lácteos'
  | 'Panadería'
  | 'Otros'

export type RecipeCategory =
  | 'saludable'
  | 'alta proteína'
  | 'baja caloría'
  | 'económica'
  | 'rápida'
  | 'familiar'
  | 'elaborada'
  | 'vianda'
  | 'baja en harinas'
  | 'sin fritura'
  | 'argentina'
  | 'mexicana adaptada'
  | 'gallega adaptada'
  | 'brasileña adaptada'
  | 'italiana simple'
  | 'casera tradicional'
  | 'parrilla'
  | 'horno'
  | 'olla'

export type Difficulty = 'Fácil' | 'Media' | 'Alta'

export interface Ingredient {
  nombre: string
  cantidad: number
  unidad: string
  rubro: PurchaseCategory
}

export interface Recipe {
  id: string
  nombre: string
  pais_estilo: string
  categoria: RecipeCategory[]
  comida: MealType[]
  porciones: number
  tiempo_minutos: number
  dificultad: Difficulty
  ingredientes: Ingredient[]
  preparacion: string[]
  reemplazos: string[]
  nota: string
  fuente_nombre?: string
  fuente_url?: string
}

export interface PlanConfig {
  people: number
  days: string[]
  meals: MealType[]
  preferences: string
}

export interface MealSlot {
  id: string
  day: string
  meal: MealType
  targetCategory: RecipeCategory
  recipeId?: string
  portions: number
  optionOffset: number
}

export interface ShoppingListItem {
  id: string
  nombre: string
  cantidad: number
  unidad: string
  rubro: PurchaseCategory
  comprado: boolean
  manual?: boolean
}

export interface ShoppingEdits {
  checked: Record<string, boolean>
  overrides: Record<string, { cantidad: number; unidad: string }>
  deleted: string[]
  manual: ShoppingListItem[]
}
