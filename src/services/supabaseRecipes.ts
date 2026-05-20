import { supabase } from '../lib/supabase'

export interface SupabaseRecipe {
  id: string
  title: string
  description: string | null
  category: string | null
  cuisine: string | null
  meal_type: string | null
  difficulty: string | null
  prep_time_minutes: number | null
  servings: number | null
  instructions: string | null
  created_at: string
  updated_at: string
}

export type CreateSupabaseRecipe = Omit<SupabaseRecipe, 'id' | 'created_at' | 'updated_at'>

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado. Revisá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.')
  }
  return supabase
}

export async function getSupabaseRecipes(): Promise<SupabaseRecipe[]> {
  const client = requireSupabase()
  const { data, error } = await client.from('recipes').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createSupabaseRecipe(recipe: CreateSupabaseRecipe): Promise<SupabaseRecipe> {
  const client = requireSupabase()
  const { data, error } = await client.from('recipes').insert(recipe).select('*').single()
  if (error) throw error
  return data
}
