import {
  CalendarDays,
  Check,
  Clipboard,
  Database,
  Download,
  Heart,
  ListPlus,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Utensils,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { recipes } from './data/recipes'
import {
  categoryLabels,
  createMealSlots,
  defaultConfig,
  findRecipe,
  getRecipeOptions,
  mealLabels,
  weekDays,
} from './lib/planner'
import { buildShoppingList, formatShoppingList, groupShoppingList } from './lib/shoppingList'
import { loadFromStorage, saveToStorage } from './lib/storage'
import { isSupabaseConfigured } from './lib/supabase'
import { createSupabaseRecipe, getSupabaseRecipes, type SupabaseRecipe } from './services/supabaseRecipes'
import type { MealSlot, MealType, PlanConfig, PurchaseCategory, Recipe, RecipeCategory, ShoppingEdits } from './types'

type View = 'config' | 'suggestions' | 'plan' | 'shopping' | 'favorites' | 'supabase'

const emptyEdits: ShoppingEdits = {
  checked: {},
  overrides: {},
  deleted: [],
  manual: [],
}

const navItems: Array<{ id: View; label: string; icon: typeof Utensils }> = [
  { id: 'config', label: 'Configurar', icon: CalendarDays },
  { id: 'suggestions', label: 'Recetas', icon: Utensils },
  { id: 'plan', label: 'Plan', icon: Sparkles },
  { id: 'shopping', label: 'Compras', icon: ShoppingBasket },
  { id: 'favorites', label: 'Favoritos', icon: Heart },
  { id: 'supabase', label: 'Supabase', icon: Database },
]

const mealTypes: MealType[] = ['desayuno', 'almuerzo', 'merienda', 'cena']
const purchaseCategories: PurchaseCategory[] = ['Verdulería', 'Carnicería', 'Almacén', 'Lácteos', 'Panadería', 'Otros']

function App() {
  const [view, setView] = useState<View>('config')
  const [config, setConfig] = useState<PlanConfig>(() => loadFromStorage('meal-plan-config', defaultConfig))
  const [slots, setSlots] = useState<MealSlot[]>(() =>
    loadFromStorage('meal-plan-slots', createMealSlots(defaultConfig)),
  )
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFromStorage('meal-plan-favorites', []))
  const [shoppingEdits, setShoppingEdits] = useState<ShoppingEdits>(() =>
    loadFromStorage('meal-plan-shopping-edits', emptyEdits),
  )
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null)
  const [missingSelections, setMissingSelections] = useState<MealSlot[]>([])
  const [manualDraft, setManualDraft] = useState({
    nombre: '',
    cantidad: 1,
    unidad: 'unidad',
    rubro: 'Otros' as PurchaseCategory,
  })

  useEffect(() => saveToStorage('meal-plan-config', config), [config])
  useEffect(() => saveToStorage('meal-plan-slots', slots), [slots])
  useEffect(() => saveToStorage('meal-plan-favorites', favoriteIds), [favoriteIds])
  useEffect(() => saveToStorage('meal-plan-shopping-edits', shoppingEdits), [shoppingEdits])

  const selectedCount = slots.filter((slot) => slot.recipeId).length
  const shoppingItems = useMemo(() => buildShoppingList(recipes, slots, shoppingEdits), [slots, shoppingEdits])
  const groupedShopping = useMemo(() => groupShoppingList(shoppingItems), [shoppingItems])
  const favoriteRecipes = recipes.filter((recipe) => favoriteIds.includes(recipe.id))

  function updateConfig(nextConfig: Partial<PlanConfig>) {
    setConfig((current) => ({ ...current, ...nextConfig }))
  }

  function toggleDay(day: string) {
    updateConfig({
      days: config.days.includes(day) ? config.days.filter((item) => item !== day) : [...config.days, day],
    })
  }

  function toggleMeal(meal: MealType) {
    updateConfig({
      meals: config.meals.includes(meal) ? config.meals.filter((item) => item !== meal) : [...config.meals, meal],
    })
  }

  function applyPlanConfiguration() {
    const safeConfig = {
      ...config,
      people: Math.max(1, config.people),
      days: config.days.length > 0 ? config.days : weekDays.slice(0, 5),
      meals: config.meals.length > 0 ? config.meals : (['almuerzo', 'cena'] as MealType[]),
    }
    setConfig(safeConfig)
    setSlots(createMealSlots(safeConfig, slots))
    setTimeout(() => document.getElementById('meal-style-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  function confirmStyles() {
    setView('suggestions')
  }

  function updateSlot(slotId: string, changes: Partial<MealSlot>) {
    setSlots((current) => current.map((slot) => (slot.id === slotId ? { ...slot, ...changes } : slot)))
  }

  function chooseRecipe(slotId: string, recipeId: string) {
    updateSlot(slotId, { recipeId })
  }

  function confirmRecipeSelections() {
    const missing = slots.filter((slot) => !slot.recipeId)
    if (missing.length > 0) {
      setMissingSelections(missing)
      return
    }
    setView('plan')
  }

  function moreOptions(slotId: string) {
    setSlots((current) =>
      current.map((slot) =>
        slot.id === slotId ? { ...slot, optionOffset: slot.optionOffset + 3, recipeId: undefined } : slot,
      ),
    )
  }

  function removeSlot(slotId: string) {
    setSlots((current) => current.filter((slot) => slot.id !== slotId))
  }

  function duplicateSlot(slot: MealSlot) {
    const target = slots.find((candidate) => candidate.id !== slot.id && candidate.meal === slot.meal && !candidate.recipeId)
    if (!target || !slot.recipeId) return
    updateSlot(target.id, { recipeId: slot.recipeId, portions: slot.portions })
  }

  function toggleFavorite(recipeId: string) {
    setFavoriteIds((current) =>
      current.includes(recipeId) ? current.filter((id) => id !== recipeId) : [...current, recipeId],
    )
  }

  function setShoppingChecked(itemId: string, checked: boolean) {
    setShoppingEdits((current) => ({
      ...current,
      checked: { ...current.checked, [itemId]: checked },
      manual: current.manual.map((item) => (item.id === itemId ? { ...item, comprado: checked } : item)),
    }))
  }

  function editShoppingItem(itemId: string, cantidad: number, unidad: string) {
    setShoppingEdits((current) => ({
      ...current,
      overrides: { ...current.overrides, [itemId]: { cantidad: Math.max(0, cantidad), unidad } },
      manual: current.manual.map((item) => (item.id === itemId ? { ...item, cantidad: Math.max(0, cantidad), unidad } : item)),
    }))
  }

  function deleteShoppingItem(itemId: string) {
    setShoppingEdits((current) => ({
      ...current,
      deleted: current.deleted.includes(itemId) ? current.deleted : [...current.deleted, itemId],
      manual: current.manual.filter((item) => item.id !== itemId),
    }))
  }

  function addManualItem() {
    if (!manualDraft.nombre.trim()) return
    const id = `manual-${Date.now()}`
    setShoppingEdits((current) => ({
      ...current,
      manual: [
        ...current.manual,
        {
          id,
          nombre: manualDraft.nombre.trim(),
          cantidad: manualDraft.cantidad,
          unidad: manualDraft.unidad,
          rubro: manualDraft.rubro,
          comprado: false,
          manual: true,
        },
      ],
    }))
    setManualDraft({ nombre: '', cantidad: 1, unidad: 'unidad', rubro: 'Otros' })
  }

  async function copyShoppingList() {
    await navigator.clipboard.writeText(formatShoppingList(shoppingItems))
  }

  function exportShoppingList() {
    const printable = window.open('', '_blank', 'width=800,height=900')
    if (!printable) return

    const rows = formatShoppingList(shoppingItems)
      .split('\n')
      .map((line) => {
        if (!line.trim()) return '<br />'
        const isCategory = !line.startsWith('[ ]') && !line.startsWith('[x]')
        return isCategory ? `<h2>${escapeHtml(line)}</h2>` : `<p>${escapeHtml(line)}</p>`
      })
      .join('')

    printable.document.write(`
      <!doctype html>
      <html lang="es-AR">
        <head>
          <meta charset="utf-8" />
          <title>Lista de compras</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #1c1917; }
            h1 { margin: 0 0 8px; font-size: 28px; }
            h2 { margin: 24px 0 8px; font-size: 18px; color: #047857; border-bottom: 1px solid #d6d3d1; padding-bottom: 6px; }
            p { margin: 7px 0; font-size: 14px; }
            .meta { color: #57534e; margin-bottom: 24px; }
          </style>
        </head>
        <body>
          <h1>Lista de compras</h1>
          <p class="meta">Generada desde el planificador de comidas.</p>
          ${rows}
          <script>
            window.addEventListener('load', () => {
              window.print();
            });
          </script>
        </body>
      </html>
    `)
    printable.document.close()
  }

  return (
    <div className="min-h-screen bg-[#fff8ed] text-stone-900">
      <header className="border-b border-orange-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <Utensils size={17} /> Planificador familiar
              </p>
              <h1 className="mt-1 text-3xl font-bold leading-tight text-stone-950 sm:text-4xl">
                Comidas semanales y lista de compras
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">
                Recetas caseras, realistas para Argentina, con ingredientes de supermercado, almacén, carnicería y
                verdulería.
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Las opciones saludables son orientativas y no reemplazan a un nutricionista.
            </div>
          </div>

          <nav className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                    view === item.id
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-orange-100 bg-white text-stone-700 hover:border-emerald-300'
                  }`}
                >
                  <Icon size={17} />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {view === 'config' && (
          <ConfigView
            config={config}
            slots={slots}
            onPeopleChange={(people) => updateConfig({ people })}
            onPreferenceChange={(preferences) => updateConfig({ preferences })}
            onToggleDay={toggleDay}
            onToggleMeal={toggleMeal}
            onApplyConfiguration={applyPlanConfiguration}
            onConfirmStyles={confirmStyles}
            onUpdateSlot={updateSlot}
          />
        )}

        {view === 'suggestions' && (
          <SuggestionsView
            slots={slots}
            favoriteIds={favoriteIds}
            onChoose={chooseRecipe}
            onMore={moreOptions}
            onRemove={removeSlot}
            onDuplicate={duplicateSlot}
            onToggleFavorite={toggleFavorite}
            onOpenRecipe={setSelectedRecipe}
            onUpdateSlot={updateSlot}
            onConfirmSelections={confirmRecipeSelections}
          />
        )}

        {view === 'plan' && (
          <PlanView
            slots={slots}
            selectedCount={selectedCount}
            onOpenRecipe={setSelectedRecipe}
            onRemove={removeSlot}
            onGoShopping={() => setView('shopping')}
          />
        )}

        {view === 'shopping' && (
          <ShoppingView
            groups={groupedShopping}
            itemCount={shoppingItems.length}
            manualDraft={manualDraft}
            onManualDraftChange={setManualDraft}
            onAddManual={addManualItem}
            onChecked={setShoppingChecked}
            onEdit={editShoppingItem}
            onDelete={deleteShoppingItem}
            onCopy={copyShoppingList}
            onExport={exportShoppingList}
          />
        )}

        {view === 'favorites' && (
          <FavoritesView
            recipes={favoriteRecipes}
            onOpenRecipe={setSelectedRecipe}
            onToggleFavorite={toggleFavorite}
          />
        )}

        {view === 'supabase' && <SupabaseView />}
      </main>

      {selectedRecipe && (
        <RecipeDetail
          recipe={selectedRecipe}
          favorite={favoriteIds.includes(selectedRecipe.id)}
          onClose={() => setSelectedRecipe(null)}
          onToggleFavorite={() => toggleFavorite(selectedRecipe.id)}
        />
      )}

      {missingSelections.length > 0 && (
        <MissingSelectionsModal missingSlots={missingSelections} onClose={() => setMissingSelections([])} />
      )}
    </div>
  )
}

interface ConfigViewProps {
  config: PlanConfig
  slots: MealSlot[]
  onPeopleChange: (people: number) => void
  onPreferenceChange: (preferences: string) => void
  onToggleDay: (day: string) => void
  onToggleMeal: (meal: MealType) => void
  onApplyConfiguration: () => void
  onConfirmStyles: () => void
  onUpdateSlot: (slotId: string, changes: Partial<MealSlot>) => void
}

function ConfigView(props: ConfigViewProps) {
  return (
    <section className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <Users className="text-emerald-700" size={22} />
          <h2 className="text-xl font-bold">Configuración del plan</h2>
        </div>

        <div className="mt-5 space-y-5">
          <Field label="Cantidad de personas">
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4].map((people) => (
                <button
                  key={people}
                  type="button"
                  onClick={() => props.onPeopleChange(people)}
                  className={pillClass(props.config.people === people)}
                >
                  {people}
                </button>
              ))}
              <input
                min={1}
                type="number"
                value={props.config.people}
                onChange={(event) => props.onPeopleChange(Number(event.target.value))}
                className="rounded-lg border border-orange-100 px-3 py-2 text-center font-semibold outline-none focus:border-emerald-600"
                aria-label="Cantidad personalizada de personas"
              />
            </div>
          </Field>

          <Field label="Días a planificar">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {weekDays.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => props.onToggleDay(day)}
                  className={pillClass(props.config.days.includes(day))}
                >
                  {day}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Comidas a incluir">
            <div className="grid grid-cols-2 gap-2">
              {mealTypes.map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => props.onToggleMeal(meal)}
                  className={pillClass(props.config.meals.includes(meal))}
                >
                  {mealLabels[meal]}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Preferencias o restricciones">
            <textarea
              value={props.config.preferences}
              onChange={(event) => props.onPreferenceChange(event.target.value)}
              rows={4}
              className="w-full rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
              placeholder="Ej: cenas livianas, evitar fritos, sumar opciones mexicanas adaptadas..."
            />
          </Field>

          <button
            type="button"
            onClick={props.onApplyConfiguration}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white shadow-sm hover:bg-emerald-800"
          >
            <Sparkles size={18} />
            Aplicar configuración
          </button>
        </div>
      </div>

      <div id="meal-style-panel" className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-xl font-bold">Estilo por día y comida</h2>
        <p className="mt-1 text-sm text-stone-600">
          Ajustá combinaciones como dieta al mediodía y cenas argentinas, elaboradas o internacionales adaptadas.
          Esta sección depende de la configuración anterior. Elegí el estilo de cada comida y después generá las propuestas.
        </p>
        <div className="mt-5 grid gap-3">
          {props.slots.length === 0 ? (
            <EmptyState text="Generá un plan para editar la grilla de estilos." />
          ) : (
            props.slots.map((slot) => (
              <div key={slot.id} className="grid gap-2 rounded-lg border border-orange-100 bg-orange-50/40 p-3 sm:grid-cols-3">
                <div>
                  <p className="font-bold">{slot.day}</p>
                  <p className="text-sm text-stone-600">{mealLabels[slot.meal]}</p>
                </div>
                <select
                  value={slot.targetCategory}
                  onChange={(event) =>
                    props.onUpdateSlot(slot.id, { targetCategory: event.target.value as RecipeCategory, recipeId: undefined })
                  }
                  className="rounded-lg border border-orange-100 bg-white px-3 py-2 outline-none focus:border-emerald-600 sm:col-span-2"
                >
                  {categoryLabels.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={props.onConfirmStyles}
          disabled={props.slots.length === 0}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-3 font-bold text-white shadow-sm hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          <Check size={18} />
          Generar propuestas
        </button>
      </div>
    </section>
  )
}

interface SuggestionsViewProps {
  slots: MealSlot[]
  favoriteIds: string[]
  onChoose: (slotId: string, recipeId: string) => void
  onMore: (slotId: string) => void
  onRemove: (slotId: string) => void
  onDuplicate: (slot: MealSlot) => void
  onToggleFavorite: (recipeId: string) => void
  onOpenRecipe: (recipe: Recipe) => void
  onUpdateSlot: (slotId: string, changes: Partial<MealSlot>) => void
  onConfirmSelections: () => void
}

function SuggestionsView(props: SuggestionsViewProps) {
  return (
    <section className="space-y-4">
      <SectionHeader
        icon={<Utensils size={22} />}
        title="Recetas sugeridas"
        text="Elegí una receta por comida, cambiá el estilo o pedí más opciones."
      />
      <div className="flex flex-col gap-3 rounded-lg border border-orange-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold">Confirmación de recetas</p>
          <p className="text-sm text-stone-600">
            {props.slots.filter((slot) => slot.recipeId).length} de {props.slots.length} comidas tienen receta elegida.
          </p>
        </div>
        <button
          type="button"
          onClick={props.onConfirmSelections}
          className="flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800"
        >
          <Check size={18} />
          Confirmar opciones elegidas
        </button>
      </div>

      {props.slots.length === 0 ? (
        <EmptyState text="Todavía no hay comidas configuradas. Volvé a Configurar y generá propuestas." />
      ) : (
        props.slots.map((slot) => {
          const options = getRecipeOptions(recipes, slot)
          const selected = findRecipe(recipes, slot.recipeId)
          return (
            <article key={slot.id} className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-emerald-700">
                    {slot.day} · {mealLabels[slot.meal]}
                  </p>
                  <h3 className="text-lg font-bold">Objetivo: {slot.targetCategory}</h3>
                  {selected && <p className="mt-1 text-sm text-stone-600">Seleccionada: {selected.nombre}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={slot.targetCategory}
                    onChange={(event) =>
                      props.onUpdateSlot(slot.id, {
                        targetCategory: event.target.value as RecipeCategory,
                        recipeId: undefined,
                        optionOffset: 0,
                      })
                    }
                    className="rounded-lg border border-orange-100 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    {categoryLabels.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => props.onMore(slot.id)} className="iconButton" title="Más opciones">
                    <RefreshCw size={17} />
                  </button>
                  <button type="button" onClick={() => props.onDuplicate(slot)} className="iconButton" title="Duplicar receta">
                    <ListPlus size={17} />
                  </button>
                  <button type="button" onClick={() => props.onRemove(slot.id)} className="iconButton" title="Eliminar comida">
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>

              {options.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  No hay recetas para {mealLabels[slot.meal].toLowerCase()} con objetivo “{slot.targetCategory}”.
                  Cambiá el estilo o sumá nuevas recetas a la base.
                </div>
              ) : (
                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {options.map((recipe) => (
                    <RecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      selected={slot.recipeId === recipe.id}
                      favorite={props.favoriteIds.includes(recipe.id)}
                      onChoose={() => props.onChoose(slot.id, recipe.id)}
                      onOpen={() => props.onOpenRecipe(recipe)}
                      onToggleFavorite={() => props.onToggleFavorite(recipe.id)}
                    />
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center gap-2">
                <span className="text-sm font-semibold text-stone-600">Porciones</span>
                <input
                  type="number"
                  min={1}
                  value={slot.portions}
                  onChange={(event) => props.onUpdateSlot(slot.id, { portions: Number(event.target.value) })}
                  className="w-24 rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
                />
              </div>
            </article>
          )
        })
      )}
    </section>
  )
}

function RecipeCard(props: {
  recipe: Recipe
  selected?: boolean
  favorite?: boolean
  onChoose?: () => void
  onOpen: () => void
  onToggleFavorite: () => void
}) {
  return (
    <div className={`rounded-lg border p-4 ${props.selected ? 'border-emerald-600 bg-emerald-50' : 'border-orange-100 bg-white'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase text-amber-700">{props.recipe.pais_estilo}</p>
          <h4 className="mt-1 font-bold leading-snug">{props.recipe.nombre}</h4>
        </div>
        <button
          type="button"
          onClick={props.onToggleFavorite}
          className={`rounded-lg p-2 ${props.favorite ? 'bg-rose-100 text-rose-700' : 'bg-stone-100 text-stone-600'}`}
          title="Favorito"
        >
          <Heart size={16} fill={props.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded bg-orange-100 px-2 py-1">{props.recipe.tiempo_minutos} min</span>
        <span className="rounded bg-emerald-100 px-2 py-1">{props.recipe.dificultad}</span>
        <span className="rounded bg-sky-100 px-2 py-1">{props.recipe.porciones} porc.</span>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-stone-600">{props.recipe.nota}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={props.onOpen} className="rounded-lg border border-orange-100 px-3 py-2 text-sm font-semibold">
          Ver ficha
        </button>
        {props.onChoose && (
          <button
            type="button"
            onClick={props.onChoose}
            className={`rounded-lg px-3 py-2 text-sm font-bold ${
              props.selected ? 'bg-emerald-700 text-white' : 'bg-stone-900 text-white'
            }`}
          >
            {props.selected ? 'Elegida' : 'Elegir'}
          </button>
        )}
      </div>
    </div>
  )
}

function PlanView(props: {
  slots: MealSlot[]
  selectedCount: number
  onOpenRecipe: (recipe: Recipe) => void
  onRemove: (slotId: string) => void
  onGoShopping: () => void
}) {
  const days = Array.from(new Set(props.slots.map((slot) => slot.day)))

  return (
    <section className="space-y-4">
      <SectionHeader
        icon={<CalendarDays size={22} />}
        title="Plan semanal"
        text={`${props.selectedCount} comidas seleccionadas. Revisá el calendario antes de generar la lista.`}
      />
      <div className="grid gap-3 lg:grid-cols-5">
        {days.map((day) => (
          <div key={day} className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
            <h3 className="font-bold">{day}</h3>
            <div className="mt-3 space-y-3">
              {props.slots
                .filter((slot) => slot.day === day)
                .map((slot) => {
                  const recipe = findRecipe(recipes, slot.recipeId)
                  return (
                    <div key={slot.id} className="rounded-lg bg-orange-50 p-3">
                      <p className="text-xs font-bold uppercase text-amber-700">{mealLabels[slot.meal]}</p>
                      {recipe ? (
                        <>
                          <button
                            type="button"
                            onClick={() => props.onOpenRecipe(recipe)}
                            className="mt-1 text-left font-semibold text-stone-900 hover:text-emerald-700"
                          >
                            {recipe.nombre}
                          </button>
                          <p className="mt-1 text-xs text-stone-600">{slot.portions} porciones</p>
                        </>
                      ) : (
                        <p className="mt-1 text-sm text-stone-500">Sin receta elegida</p>
                      )}
                      <button
                        type="button"
                        onClick={() => props.onRemove(slot.id)}
                        className="mt-2 text-xs font-semibold text-rose-700"
                      >
                        Eliminar
                      </button>
                    </div>
                  )
                })}
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={props.onGoShopping}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800 sm:w-auto"
      >
        <ShoppingBasket size={18} />
        Generar lista de compras
      </button>
    </section>
  )
}

function ShoppingView(props: {
  groups: Record<PurchaseCategory, ReturnType<typeof groupShoppingList>[PurchaseCategory]>
  itemCount: number
  manualDraft: { nombre: string; cantidad: number; unidad: string; rubro: PurchaseCategory }
  onManualDraftChange: (draft: { nombre: string; cantidad: number; unidad: string; rubro: PurchaseCategory }) => void
  onAddManual: () => void
  onChecked: (itemId: string, checked: boolean) => void
  onEdit: (itemId: string, cantidad: number, unidad: string) => void
  onDelete: (itemId: string) => void
  onCopy: () => void
  onExport: () => void
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SectionHeader icon={<ShoppingBasket size={22} />} title="Lista de compras" text={`${props.itemCount} productos consolidados.`} />
        <div className="flex gap-2">
          <button type="button" onClick={props.onCopy} className="actionButton">
            <Clipboard size={17} /> Copiar
          </button>
          <button type="button" onClick={props.onExport} className="actionButton">
            <Download size={17} /> PDF
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
        <h3 className="font-bold">Agregar producto manual</h3>
        <div className="mt-3 grid gap-2 md:grid-cols-[1fr_120px_120px_160px_auto]">
          <input
            value={props.manualDraft.nombre}
            onChange={(event) => props.onManualDraftChange({ ...props.manualDraft, nombre: event.target.value })}
            placeholder="Ej: servilletas"
            className="rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
          />
          <input
            type="number"
            min={0}
            value={props.manualDraft.cantidad}
            onChange={(event) => props.onManualDraftChange({ ...props.manualDraft, cantidad: Number(event.target.value) })}
            className="rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
          />
          <input
            value={props.manualDraft.unidad}
            onChange={(event) => props.onManualDraftChange({ ...props.manualDraft, unidad: event.target.value })}
            className="rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
          />
          <select
            value={props.manualDraft.rubro}
            onChange={(event) => props.onManualDraftChange({ ...props.manualDraft, rubro: event.target.value as PurchaseCategory })}
            className="rounded-lg border border-orange-100 px-3 py-2 outline-none focus:border-emerald-600"
          >
            {purchaseCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <button type="button" onClick={props.onAddManual} className="rounded-lg bg-stone-900 px-4 py-2 font-bold text-white">
            Agregar
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {purchaseCategories.map((category) => {
          const items = props.groups[category]
          if (items.length === 0) return null
          return (
            <div key={category} className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
              <h3 className="font-bold">{category}</h3>
              <div className="mt-3 space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_96px_90px_auto] ${
                      item.comprado ? 'border-emerald-100 bg-emerald-50' : 'border-orange-100 bg-orange-50/40'
                    }`}
                  >
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={item.comprado}
                        onChange={(event) => props.onChecked(item.id, event.target.checked)}
                        className="h-4 w-4 accent-emerald-700"
                      />
                      <span className={item.comprado ? 'text-stone-500 line-through' : ''}>{item.nombre}</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={item.cantidad}
                      onChange={(event) => props.onEdit(item.id, Number(event.target.value), item.unidad)}
                      className="rounded-lg border border-orange-100 bg-white px-2 py-1 outline-none focus:border-emerald-600"
                    />
                    <input
                      value={item.unidad}
                      onChange={(event) => props.onEdit(item.id, item.cantidad, event.target.value)}
                      className="rounded-lg border border-orange-100 bg-white px-2 py-1 outline-none focus:border-emerald-600"
                    />
                    <button type="button" onClick={() => props.onDelete(item.id)} className="iconButton" title="Eliminar producto">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function FavoritesView(props: {
  recipes: Recipe[]
  onOpenRecipe: (recipe: Recipe) => void
  onToggleFavorite: (recipeId: string) => void
}) {
  return (
    <section className="space-y-4">
      <SectionHeader icon={<Heart size={22} />} title="Favoritos" text="Recetas guardadas para volver a usarlas." />
      {props.recipes.length === 0 ? (
        <EmptyState text="Todavía no marcaste recetas favoritas." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {props.recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              favorite
              onOpen={() => props.onOpenRecipe(recipe)}
              onToggleFavorite={() => props.onToggleFavorite(recipe.id)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function SupabaseView() {
  const [remoteRecipes, setRemoteRecipes] = useState<SupabaseRecipe[]>([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadRecipes() {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      const data = await getSupabaseRecipes()
      setRemoteRecipes(data)
      setMessage(`Conexión OK. ${data.length} recetas leídas desde Supabase.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo leer Supabase.')
    } finally {
      setLoading(false)
    }
  }

  async function createTestRecipe() {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      await createSupabaseRecipe({
        title: `Receta de prueba ${new Date().toLocaleTimeString('es-AR')}`,
        description: 'Creada desde la app para validar la conexión con Supabase.',
        category: 'prueba',
        cuisine: 'Argentina',
        meal_type: 'cena',
        difficulty: 'Fácil',
        prep_time_minutes: 15,
        servings: 2,
        instructions: 'Registro de prueba. Puede borrarse desde Supabase.',
      })
      await loadRecipes()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear la receta de prueba.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isSupabaseConfigured) {
      void loadRecipes()
    }
  }, [])

  return (
    <section className="space-y-4">
      <SectionHeader
        icon={<Database size={22} />}
        title="Prueba de Supabase"
        text="Validá que el deploy y la base puedan leer la tabla recipes."
      />

      <div className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">Estado de conexión</p>
            <p className={`mt-1 text-sm ${isSupabaseConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
              {isSupabaseConfigured
                ? 'Variables detectadas. La app intentará leer desde Supabase.'
                : 'Faltan VITE_SUPABASE_URL y/o VITE_SUPABASE_ANON_KEY. La app sigue funcionando con recetas locales.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadRecipes}
              disabled={!isSupabaseConfigured || loading}
              className="actionButton disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Leer recetas
            </button>
            <button
              type="button"
              onClick={createTestRecipe}
              disabled={!isSupabaseConfigured || loading}
              className="actionButton disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ListPlus size={17} />
              Crear prueba
            </button>
          </div>
        </div>

        {loading && <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">Conectando con Supabase...</p>}
        {message && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
        {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {remoteRecipes.length === 0 ? (
          <EmptyState text="Todavía no hay recetas cargadas desde Supabase o falta configurar el proyecto." />
        ) : (
          remoteRecipes.map((recipe) => (
            <div key={recipe.id} className="rounded-lg border border-orange-100 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase text-amber-700">{recipe.cuisine ?? 'Sin cocina'}</p>
              <h3 className="mt-1 font-bold">{recipe.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{recipe.description ?? 'Sin descripción'}</p>
            </div>
          ))
        )}
      </div>
    </section>
  )
}

function RecipeDetail(props: {
  recipe: Recipe
  favorite: boolean
  onClose: () => void
  onToggleFavorite: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-stone-950/45 p-0 sm:items-center sm:p-6">
      <div className="max-h-[92vh] w-full overflow-auto rounded-t-lg bg-white p-5 shadow-xl sm:mx-auto sm:max-w-3xl sm:rounded-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase text-amber-700">{props.recipe.pais_estilo}</p>
            <h2 className="mt-1 text-2xl font-bold">{props.recipe.nombre}</h2>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <span className="rounded bg-orange-100 px-2 py-1">{props.recipe.tiempo_minutos} minutos</span>
              <span className="rounded bg-emerald-100 px-2 py-1">{props.recipe.dificultad}</span>
              <span className="rounded bg-sky-100 px-2 py-1">{props.recipe.porciones} porciones base</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={props.onToggleFavorite} className="iconButton" title="Favorito">
              <Heart size={18} fill={props.favorite ? 'currentColor' : 'none'} />
            </button>
            <button type="button" onClick={props.onClose} className="iconButton" title="Cerrar">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <h3 className="font-bold">Ingredientes</h3>
            <ul className="mt-2 space-y-2">
              {props.recipe.ingredientes.map((ingredient) => (
                <li key={`${ingredient.nombre}-${ingredient.unidad}`} className="flex items-center justify-between rounded-lg bg-orange-50 px-3 py-2">
                  <span>{ingredient.nombre}</span>
                  <span className="font-semibold">
                    {ingredient.cantidad} {ingredient.unidad}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-bold">Preparación</h3>
            <ol className="mt-2 space-y-2">
              {props.recipe.preparacion.map((step, index) => (
                <li key={step} className="flex gap-2 rounded-lg bg-emerald-50 px-3 py-2">
                  <span className="font-bold text-emerald-700">{index + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <InfoBlock title="Reemplazos" items={props.recipe.reemplazos} />
          <div className="rounded-lg bg-amber-50 p-4">
            <h3 className="font-bold">Nota práctica</h3>
            <p className="mt-2 text-sm leading-6 text-stone-700">{props.recipe.nota}</p>
            {props.recipe.fuente_url && (
              <a
                href={props.recipe.fuente_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex text-sm font-bold text-emerald-800 underline"
              >
                Fuente: {props.recipe.fuente_nombre ?? 'receta original'}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function MissingSelectionsModal(props: { missingSlots: MealSlot[]; onClose: () => void }) {
  const groupedByDay = props.missingSlots.reduce<Record<string, MealSlot[]>>((groups, slot) => {
    return {
      ...groups,
      [slot.day]: [...(groups[slot.day] ?? []), slot],
    }
  }, {})

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-stone-950/45 p-0 sm:items-center sm:p-6">
      <div className="w-full rounded-t-lg bg-white p-5 shadow-xl sm:mx-auto sm:max-w-xl sm:rounded-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase text-rose-700">Faltan selecciones</p>
            <h2 className="mt-1 text-2xl font-bold">Completá el plan antes de continuar</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Para confirmar las opciones elegidas, seleccioná una receta en cada comida configurada.
            </p>
          </div>
          <button type="button" onClick={props.onClose} className="iconButton" title="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 max-h-[45vh] overflow-auto rounded-lg border border-orange-100">
          {Object.entries(groupedByDay).map(([day, slotsForDay]) => (
            <div key={day} className="border-b border-orange-100 p-4 last:border-b-0">
              <h3 className="font-bold">{day}</h3>
              <ul className="mt-2 space-y-2 text-sm text-stone-700">
                {slotsForDay.map((slot) => (
                  <li key={slot.id} className="rounded-lg bg-rose-50 px-3 py-2">
                    Falta elegir receta para <strong>{mealLabels[slot.meal]}</strong> con objetivo{' '}
                    <strong>{slot.targetCategory}</strong>.
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={props.onClose}
          className="mt-5 flex w-full items-center justify-center rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800"
        >
          Volver a elegir recetas
        </button>
      </div>
    </div>
  )
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-stone-700">{props.label}</span>
      {props.children}
    </label>
  )
}

function SectionHeader(props: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-emerald-100 p-2 text-emerald-800">{props.icon}</div>
      <div>
        <h2 className="text-xl font-bold">{props.title}</h2>
        <p className="text-sm leading-6 text-stone-600">{props.text}</p>
      </div>
    </div>
  )
}

function InfoBlock(props: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg bg-sky-50 p-4">
      <h3 className="font-bold">{props.title}</h3>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-stone-700">
        {props.items.map((item) => (
          <li key={item} className="flex gap-2">
            <Check className="mt-1 shrink-0 text-emerald-700" size={15} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

function EmptyState(props: { text: string }) {
  return <div className="rounded-lg border border-dashed border-orange-200 bg-white p-6 text-center text-stone-600">{props.text}</div>
}

function pillClass(active: boolean): string {
  return `rounded-lg border px-3 py-2 text-sm font-semibold transition ${
    active ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-orange-100 bg-white text-stone-700 hover:border-emerald-300'
  }`
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

export default App
