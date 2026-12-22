-- Tempo online: matches, ratings, chat, forum, daily results.
-- Everything lives in a private schema. Browsers cannot read or write any of it directly:
-- only the "api" Edge Function can, after it has checked who is asking and whether they may.
create schema if not exists tempo;
revoke all on schema tempo from public;

create table tempo.players (
  id uuid primary key, name text not null, guest boolean not null default false, role text not null default 'player' check (role in ('player','mod')),
  bio text not null default '', color text not null default '#4DA6FF', dms text not null default 'friends' check (dms in ('friends','everyone','nobody')),
  created bigint not null, seen bigint not null, muted_until bigint not null default 0
);
create unique index players_name on tempo.players (lower(name));
create index players_seen on tempo.players (seen);

create table tempo.ratings (
  player uuid not null references tempo.players on delete cascade, pool text not null, r int not null default 1000, peak int not null default 1000,
  games int not null default 0, w int not null default 0, l int not null default 0, d int not null default 0, at bigint not null default 0, primary key (player, pool)
);
create index ratings_top on tempo.ratings (pool, r desc);
create table tempo.rating_log (id bigint generated always as identity primary key, player uuid not null references tempo.players on delete cascade, pool text not null, r int not null, at bigint not null);
create index rating_log_who on tempo.rating_log (player, pool, at);

create table tempo.games (
  id text primary key, variant text not null, pool text not null, rated boolean not null, base int not null, inc int not null,
  white uuid references tempo.players on delete set null, black uuid references tempo.players on delete set null,
  first jsonb not null, state jsonb not null, moves jsonb not null default '[]', cw int not null, cb int not null, turn_at bigint not null,
  status text not null check (status in ('setup','play','done')), result text, why text, rev int not null default 1, draw_by text, rematch text not null default '', next text,
  rw int, rb int, dw int, db int, created bigint not null, ended bigint
);
create index games_white on tempo.games (white, created desc); create index games_black on tempo.games (black, created desc); create index games_live on tempo.games (status, created desc);

create table tempo.seeks (
  id text primary key, player uuid not null references tempo.players on delete cascade, variant text not null, pool text not null, base int not null, inc int not null, rated boolean not null,
  rating int not null, color text not null default 'r', code text unique, target uuid references tempo.players on delete cascade, game text, created bigint not null, beat bigint not null
);
create index seeks_open on tempo.seeks (pool, base, inc, rated) where code is null and game is null;

create table tempo.friends (a uuid not null references tempo.players on delete cascade, b uuid not null references tempo.players on delete cascade, ok boolean not null default false, at bigint not null, primary key (a, b));
create index friends_b on tempo.friends (b);
create table tempo.blocks (a uuid not null references tempo.players on delete cascade, b uuid not null references tempo.players on delete cascade, primary key (a, b));

create table tempo.messages (id bigint generated always as identity primary key, room text not null, who uuid not null references tempo.players on delete cascade, body text not null, at bigint not null, hidden boolean not null default false);
create index messages_room on tempo.messages (room, id desc);
create table tempo.reads (player uuid not null references tempo.players on delete cascade, room text not null, upto bigint not null, primary key (player, room));

create table tempo.posts (
  id bigint generated always as identity primary key, who uuid not null references tempo.players on delete cascade, topic text not null, title text not null, body text not null,
  at bigint not null, last_at bigint not null, likes int not null default 0, replies int not null default 0, pinned boolean not null default false, hidden boolean not null default false
);
create index posts_new on tempo.posts (hidden, pinned desc, last_at desc);
create table tempo.comments (id bigint generated always as identity primary key, post bigint not null references tempo.posts on delete cascade, who uuid not null references tempo.players on delete cascade, body text not null, at bigint not null, likes int not null default 0, hidden boolean not null default false);
create index comments_post on tempo.comments (post, id);
create table tempo.likes (player uuid not null references tempo.players on delete cascade, kind text not null, target bigint not null, primary key (player, kind, target));
create table tempo.reports (id bigint generated always as identity primary key, who uuid not null references tempo.players on delete cascade, kind text not null, target text not null, reason text not null, at bigint not null, open boolean not null default true, unique (who, kind, target));

create table tempo.daily (day date not null, player uuid not null references tempo.players on delete cascade, clean boolean not null, ms int not null, at bigint not null, primary key (day, player));
create table tempo.hits (player text not null, kind text not null, at bigint not null);
create index hits_who on tempo.hits (player, kind, at);
create table tempo.kv (k text primary key, v jsonb not null, at bigint not null);

-- Row-level security on top, so nothing leaks even if the schema is ever exposed by mistake.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'tempo' loop execute format('alter table tempo.%I enable row level security', t.tablename); end loop;
end $$;
