-- Complète la table des commandes pour le paiement en ligne (rien n'est effacé)
alter table public.commandes
  add column if not exists session_stripe text unique,
  add column if not exists email      text not null default '',
  add column if not exists nom        text not null default '',
  add column if not exists telephone  text not null default '',
  add column if not exists devise     text check (devise in ('eur', 'mad', 'usd')),
  add column if not exists sous_total numeric(10,2),
  add column if not exists livraison  numeric(10,2) not null default 0,
  add column if not exists total      numeric(10,2),
  add column if not exists suivi      text not null default '',
  add column if not exists paiement   text not null default '';
create index if not exists commandes_date_idx on public.commandes (created_at desc);

-- Un client qui supprime son compte ne bloque plus : la commande reste (comptabilité), sans lien vers le compte.
alter table public.commandes alter column user_id drop not null;
alter table public.commandes drop constraint if exists commandes_user_id_fkey;
alter table public.commandes add constraint commandes_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;

-- Chaque client lit ses propres commandes dans « Mon compte » (règle de sécurité déjà en place dans comptes.sql)
grant select on public.commandes to authenticated;

notify pgrst, 'reload schema';
