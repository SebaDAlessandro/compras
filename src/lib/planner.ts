import type { MealSlot, MealType, PlanConfig, Recipe, RecipeCategory } from '../types'

export const weekDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export const mealLabels: Record<MealType, string> = {
  desayuno: 'Desayuno',
  almuerzo: 'Almuerzo',
  merienda: 'Merienda',
  cena: 'Cena',
}

export const categoryLabels: RecipeCategory[] = [
  'saludable',
  'alta proteína',
  'baja caloría',
  'económica',
  'rápida',
  'familiar',
  'elaborada',
  'vianda',
  'baja en harinas',
  'sin fritura',
  'argentina',
  'mexicana adaptada',
  'gallega adaptada',
  'brasileña adaptada',
  'italiana simple',
  'casera tradicional',
  'parrilla',
  'horno',
  'olla',
]

export const defaultConfig: PlanConfig = {
  people: 3,
  days: weekDays.slice(0, 5),
  meals: ['almuerzo', 'cena'],
  preferences: 'Almuerzos saludables y cenas variadas con ingredientes comunes de Argentina.',
}

export function defaultCategoryFor(dayIndex: number, meal: MealType): RecipeCategory {
  if (meal === 'almuerzo') return 'saludable'
  if (meal === 'desayuno' || meal === 'merienda') return dayIndex % 2 === 0 ? 'saludable' : 'rápida'

  const dinnerPattern: RecipeCategory[] = [
    'saludable',
    'argentina',
    'elaborada',
    'saludable',
    'argentina',
    'italiana simple',
    'familiar',
  ]
  return dinnerPattern[dayIndex % dinnerPattern.length]
}

export function createMealSlots(config: PlanConfig, previous: MealSlot[] = []): MealSlot[] {
  return config.days.flatMap((day, dayIndex) =>
    config.meals.map((meal) => {
      const id = `${day}-${meal}`.toLowerCase()
      const existing = previous.find((slot) => slot.id === id)
      return {
        id,
        day,
        meal,
        targetCategory: existing?.targetCategory ?? defaultCategoryFor(dayIndex, meal),
        recipeId: existing?.recipeId,
        portions: existing?.portions ?? config.people,
        optionOffset: existing?.optionOffset ?? 0,
      }
    }),
  )
}

export function getRecipeOptions(recipes: Recipe[], slot: MealSlot, limit = 4): Recipe[] {
  const matchingMeal = recipes.filter((recipe) => recipe.comida.includes(slot.meal))
  const matchingCategory = matchingMeal.filter((recipe) => recipe.categoria.includes(slot.targetCategory))
  const source = matchingCategory

  if (source.length <= limit) return source

  return Array.from({ length: limit }, (_, index) => source[(slot.optionOffset + index) % source.length])
}

export function scaleIngredientQuantity(quantity: number, basePortions: number, targetPortions: number): number {
  return Number(((quantity * targetPortions) / basePortions).toFixed(2))
}

export function findRecipe(recipes: Recipe[], recipeId?: string): Recipe | undefined {
  if (!recipeId) return undefined
  return recipes.find((recipe) => recipe.id === recipeId)
}
