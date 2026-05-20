create extension if not exists pgcrypto;

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text,
  cuisine text,
  meal_type text,
  difficulty text,
  prep_time_minutes integer,
  servings integer,
  instructions text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit text,
  created_at timestamptz default now()
);

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid references public.recipes(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete cascade,
  quantity numeric,
  unit text,
  notes text
);

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  planned_date date not null,
  meal_slot text not null check (meal_slot in ('desayuno', 'almuerzo', 'merienda', 'cena')),
  recipe_id uuid references public.recipes(id) on delete cascade,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text default 'open',
  created_at timestamptz default now()
);

create table if not exists public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  shopping_list_id uuid references public.shopping_lists(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  item_name text not null,
  quantity numeric,
  unit text,
  is_checked boolean default false,
  notes text,
  created_at timestamptz default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_recipes_updated_at on public.recipes;
create trigger set_recipes_updated_at
before update on public.recipes
for each row
execute function public.set_updated_at();

alter table public.recipes enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_plans enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;

create policy "public read recipes"
on public.recipes for select
to anon, authenticated
using (true);

create policy "development insert recipes"
on public.recipes for insert
to anon, authenticated
with check (true);

create policy "public read ingredients"
on public.ingredients for select
to anon, authenticated
using (true);

create policy "development insert ingredients"
on public.ingredients for insert
to anon, authenticated
with check (true);

create policy "public read recipe ingredients"
on public.recipe_ingredients for select
to anon, authenticated
using (true);

create policy "development write recipe ingredients"
on public.recipe_ingredients for all
to anon, authenticated
using (true)
with check (true);

create policy "development meal plans"
on public.meal_plans for all
to anon, authenticated
using (true)
with check (true);

create policy "development shopping lists"
on public.shopping_lists for all
to anon, authenticated
using (true)
with check (true);

create policy "development shopping list items"
on public.shopping_list_items for all
to anon, authenticated
using (true)
with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.recipes,
  public.ingredients,
  public.recipe_ingredients,
  public.meal_plans,
  public.shopping_lists,
  public.shopping_list_items
to anon, authenticated;
