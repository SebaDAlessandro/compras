import type { Ingredient, MealSlot, PurchaseCategory, Recipe, ShoppingEdits, ShoppingListItem } from '../types'
import { findRecipe, scaleIngredientQuantity } from './planner'

const categoryOrder: PurchaseCategory[] = ['Verdulería', 'Carnicería', 'Almacén', 'Lácteos', 'Panadería', 'Otros']

const unitMap: Record<string, { base: string; factor: number; display: string }> = {
  g: { base: 'g', factor: 1, display: 'g' },
  gr: { base: 'g', factor: 1, display: 'g' },
  gramos: { base: 'g', factor: 1, display: 'g' },
  kg: { base: 'g', factor: 1000, display: 'g' },
  kilo: { base: 'g', factor: 1000, display: 'g' },
  kilos: { base: 'g', factor: 1000, display: 'g' },
  ml: { base: 'ml', factor: 1, display: 'ml' },
  l: { base: 'ml', factor: 1000, display: 'ml' },
  litro: { base: 'ml', factor: 1000, display: 'ml' },
  litros: { base: 'ml', factor: 1000, display: 'ml' },
  unidad: { base: 'unidad', factor: 1, display: 'unidad' },
  unidades: { base: 'unidad', factor: 1, display: 'unidad' },
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase()
}

function normalizeIngredient(ingredient: Ingredient): Ingredient {
  const unit = ingredient.unidad.toLowerCase().trim()
  const mapped = unitMap[unit]
  if (!mapped) return ingredient
  return {
    ...ingredient,
    cantidad: ingredient.cantidad * mapped.factor,
    unidad: mapped.display,
  }
}

function displayQuantity(quantity: number, unit: string): { cantidad: number; unidad: string } {
  if (unit === 'g' && quantity >= 1000) return { cantidad: clean(quantity / 1000), unidad: 'kg' }
  if (unit === 'ml' && quantity >= 1000) return { cantidad: clean(quantity / 1000), unidad: 'l' }
  return { cantidad: clean(quantity), unidad: unit }
}

function clean(value: number): number {
  return Number(value.toFixed(2).replace(/\.00$/, ''))
}

export function buildShoppingList(recipes: Recipe[], slots: MealSlot[], edits: ShoppingEdits): ShoppingListItem[] {
  const consolidated = new Map<string, ShoppingListItem>()

  slots.forEach((slot) => {
    const recipe = findRecipe(recipes, slot.recipeId)
    if (!recipe) return

    recipe.ingredientes.forEach((rawIngredient) => {
      const scaled = {
        ...rawIngredient,
        cantidad: scaleIngredientQuantity(rawIngredient.cantidad, recipe.porciones, slot.portions),
      }
      const ingredient = normalizeIngredient(scaled)
      const key = `${normalizeName(ingredient.nombre)}|${ingredient.unidad}|${ingredient.rubro}`
      const current = consolidated.get(key)

      if (current) {
        current.cantidad = clean(current.cantidad + ingredient.cantidad)
      } else {
        consolidated.set(key, {
          id: key,
          nombre: ingredient.nombre,
          cantidad: clean(ingredient.cantidad),
          unidad: ingredient.unidad,
          rubro: ingredient.rubro,
          comprado: false,
        })
      }
    })
  })

  const generated = Array.from(consolidated.values())
    .filter((item) => !edits.deleted.includes(item.id))
    .map((item) => {
      const override = edits.overrides[item.id]
      const display = override ?? displayQuantity(item.cantidad, item.unidad)
      return {
        ...item,
        cantidad: display.cantidad,
        unidad: display.unidad,
        comprado: edits.checked[item.id] ?? false,
      }
    })

  return [...generated, ...edits.manual].sort((a, b) => {
    const categoryDiff = categoryOrder.indexOf(a.rubro) - categoryOrder.indexOf(b.rubro)
    if (categoryDiff !== 0) return categoryDiff
    return a.nombre.localeCompare(b.nombre, 'es')
  })
}

export function groupShoppingList(items: ShoppingListItem[]): Record<PurchaseCategory, ShoppingListItem[]> {
  return categoryOrder.reduce(
    (groups, category) => ({
      ...groups,
      [category]: items.filter((item) => item.rubro === category),
    }),
    {} as Record<PurchaseCategory, ShoppingListItem[]>,
  )
}

export function formatShoppingList(items: ShoppingListItem[]): string {
  const groups = groupShoppingList(items)
  return categoryOrder
    .map((category) => {
      const categoryItems = groups[category]
      if (categoryItems.length === 0) return ''
      return [
        category,
        ...categoryItems.map((item) => {
          const mark = item.comprado ? '[x]' : '[ ]'
          return `${mark} ${item.nombre}: ${item.cantidad} ${item.unidad}`
        }),
      ].join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
}
