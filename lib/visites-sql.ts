// Table des visites. À coller une seule fois dans Supabase : SQL Editor → New query → Run.
// La page /admin/visites affiche ce texte avec un bouton « Copier » tant que la table n'existe pas.
export const VISITES_SQL = `create table if not exists public.visites (
  id        bigint generated always as identity primary key,
  jour      date not null default (now() at time zone 'Europe/Paris')::date,
  page      text not null check (length(page) <= 60),
  visiteur  text not null check (length(visiteur) <= 24),
  origine   text check (length(origine) <= 60),
  mobile    boolean not null default false
);
create index if not exists visites_jour on public.visites (jour);

-- Aucun accès public : seul le site (clé secrète) peut écrire et lire.
alter table public.visites enable row level security;
revoke all on public.visites from anon, authenticated;

create or replace function public.visites_stats(debut date, fin date) returns jsonb
language sql stable set search_path = '' as $$
  with v as (select * from public.visites where jour between debut and fin)
  select jsonb_build_object(
    'jours', (select coalesce(jsonb_agg(jsonb_build_object('jour', jour, 'visiteurs', n, 'pages', p) order by jour), '[]'::jsonb)
              from (select jour, count(distinct visiteur) n, count(*) p from v group by jour) a),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('nom', page, 'visiteurs', n) order by n desc, page), '[]'::jsonb)
              from (select page, count(distinct (jour, visiteur)) n from v group by page order by n desc, page limit 12) b),
    'origines', (select coalesce(jsonb_agg(jsonb_build_object('nom', origine, 'visiteurs', n) order by n desc, origine), '[]'::jsonb)
                 from (select origine, count(distinct (jour, visiteur)) n from v where origine is not null group by origine order by n desc, origine limit 8) c),
    'mobiles', (select count(distinct (jour, visiteur)) from v where mobile)
  )
$$;
revoke execute on function public.visites_stats(date, date) from public, anon, authenticated;
grant execute on function public.visites_stats(date, date) to service_role;

-- Le site voit la nouvelle table tout de suite
notify pgrst, 'reload schema';
`
