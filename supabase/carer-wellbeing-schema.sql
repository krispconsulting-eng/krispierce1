-- Wellbeing in Full: database draft v2, 28 December 2026.
-- For the new Supabase project in Sydney (ap-southeast-2). NOT applied anywhere.
-- Replaces site/wellbeing/crm/schema.sql (5 December), which is unchanged.
--
-- Website visitors have no direct access. The website's own server adds waitlist
-- sign-ups and Stripe payments. A signed-in carer sees only their own rows.

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- 1. Waitlist. The same questions as the live form.
create table public.registrations (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  full_name    text not null,
  email        text not null,
  age_group    text not null,
  caring_for   text[] not null default '{}',  -- relationship only, never a name or health details
  country      text not null,
  region       text,
  consent_at   timestamptz not null,
  consent_text text not null                  -- the exact wording agreed to
);
create unique index registrations_email_key on public.registrations (lower(email));

-- 2. Payments, and the places they give. Written only by the server, when
-- Stripe confirms a payment or a refund. No card details are ever held.
create table public.payments (
  stripe_session_id     text primary key,
  user_id               uuid references auth.users(id) on delete set null,  -- kept for the accounts
  stripe_payment_intent text unique,          -- empty when a code covers the full price
  currency              text not null check (currency in ('usd','aud')),
  amount_cents          integer not null check (amount_cents >= 0),
  promotion_code        text,                 -- Stripe's ID, for sponsored and scholarship places
  paid_at               timestamptz not null default now(),
  refunded_at           timestamptz
);
create table public.enrolments (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  created_at      timestamptz not null default now(),
  revoked_at      timestamptz
);

-- 3. Permissions, each asked separately. A new row each time someone agrees.
create table public.consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purpose      text not null check (purpose in ('store_answers','sponsor_totals')),
  wording      text not null,
  given_at     timestamptz not null default now(),
  withdrawn_at timestamptz
);
create unique index consents_one_active on public.consents (user_id, purpose) where withdrawn_at is null;

-- 4. The 64 statements. Loaded once Kris has approved the wording.
create table public.questions (
  id           text primary key,              -- for example PHY-01
  wedge        text not null,
  position     smallint not null unique,
  statement    text not null,
  may_not_apply boolean not null default false,
  scored       boolean not null default true
);

-- 5. The survey before and after the Journey.
create table public.surveys (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stage        text not null check (stage in ('before','after')),
  version      text not null default 'v1',    -- which set of statements was used
  started_at   timestamptz not null default now(),
  submitted_at timestamptz,
  unique (user_id, stage)
);
create table public.answers (
  survey_id   uuid not null references public.surveys(id) on delete cascade,
  question_id text not null references public.questions(id),
  value       smallint check (value between 1 and 3),  -- null means "doesn't apply to me"
  primary key (survey_id, question_id)
);

-- 6. Feedback halfway (end of Week 4) and at the end (Week 8).
create table public.feedback (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stage              text not null check (stage in ('halfway','end')),
  created_at         timestamptz not null default now(),
  helped_most        text,
  could_be_better    text,
  would_recommend    text check (would_recommend in ('yes','maybe','no')),
  share_permission   text not null default 'no'
                     check (share_permission in ('no','anonymous','initials','first_name')),
  share_wording      text,
  share_withdrawn_at timestamptz,
  unique (user_id, stage),
  check (share_permission = 'no' or (stage = 'end' and share_wording is not null))
);

-- Checks used by the access rules.
create function public.is_admin() returns boolean
  language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create function public.is_enrolled() returns boolean
  language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.enrolments where user_id = auth.uid() and revoked_at is null) $$;

create function public.has_consent(p text) returns boolean
  language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.consents
                  where user_id = auth.uid() and purpose = p and withdrawn_at is null) $$;

create function public.is_open_survey(s uuid) returns boolean
  language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.surveys
                  where id = s and user_id = auth.uid() and submitted_at is null) $$;

-- "Doesn't apply to me" is only accepted where the statement allows it.
create function public.check_answer() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.value is null and not (select may_not_apply from public.questions where id = new.question_id) then
    raise exception 'This statement needs an answer';
  end if;
  return new;
end $$;
create trigger check_answer before insert or update on public.answers
  for each row execute function public.check_answer();

-- A survey is finished only when every statement has an answer. It is then fixed.
create function public.submit_survey(p_stage text) returns void
  language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select id into s from public.surveys
    where user_id = auth.uid() and stage = p_stage and submitted_at is null for update;
  if s is null then raise exception 'No open survey'; end if;
  if exists (select 1 from public.questions q where not exists
      (select 1 from public.answers a where a.survey_id = s and a.question_id = q.id)) then
    raise exception 'Some statements have no answer';
  end if;
  update public.surveys set submitted_at = now() where id = s;
end $$;

-- Carers never see a score or a percentage (Kris, 29 December 2026). They see
-- the Wheel, where it is out of balance, and what that means.
-- This view only feeds the group totals below, and nobody signed in can read it.
-- Kris chose to keep group figures for sponsors, with each person's agreement
-- (29 December 2026). That agreement is the separate 'sponsor_totals' consent.
-- PROPOSED formula: the three answers count 0, 1 and 2 points.
-- A part's percentage is its points out of the most possible, leaving out
-- "doesn't apply to me". The overall figure is the average of the parts.
create view public.wedge_percentages with (security_invoker = true) as
  select s.user_id, s.stage, s.version, q.wedge, 100 * (avg(a.value) - 1) / 2 as percentage
  from public.surveys s
  join public.answers a on a.survey_id = s.id
  join public.questions q on q.id = a.question_id
  where s.submitted_at is not null and q.scored and a.value is not null
  group by s.user_id, s.stage, s.version, q.wedge
  union all
  select t.user_id, t.stage, t.version, 'Overall', avg(t.percentage)
  from (select s.user_id, s.stage, s.version, q.wedge, 100 * (avg(a.value) - 1) / 2 as percentage
        from public.surveys s
        join public.answers a on a.survey_id = s.id
        join public.questions q on q.id = a.question_id
        where s.submitted_at is not null and q.scored and a.value is not null
        group by s.user_id, s.stage, s.version, q.wedge) t
  group by t.user_id, t.stage, t.version;

-- Totals for sponsors: only carers who agreed, only those with both surveys,
-- and never for fewer than 10 people. Kris (an admin) runs this; nobody else can.
create function public.sponsor_totals()
  returns table (wedge text, carers bigint, before_pct numeric, after_pct numeric)
  language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select b.wedge, count(*), round(avg(b.percentage)), round(avg(f.percentage))
    from public.wedge_percentages b
    join public.wedge_percentages f
      on f.user_id = b.user_id and f.wedge = b.wedge
         and f.version = b.version and f.stage = 'after'
    where b.stage = 'before'
      and exists (select 1 from public.consents c where c.user_id = b.user_id
                  and c.purpose = 'sponsor_totals' and c.withdrawn_at is null)
    group by b.wedge having count(*) >= 10;
end $$;

-- For the server only. Running record_payment twice for one payment changes nothing.
create function public.user_id_for_email(p_email text) returns uuid
  language sql stable security definer set search_path = '' as
$$ select id from auth.users where lower(email) = lower(p_email) limit 1 $$;

create function public.record_payment(p_user uuid, p_session text, p_intent text,
    p_currency text, p_amount integer, p_promotion text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.payments (stripe_session_id, user_id, stripe_payment_intent, currency, amount_cents, promotion_code)
    values (p_session, p_user, p_intent, p_currency, p_amount, p_promotion)
    on conflict (stripe_session_id) do nothing;
  if not found then return; end if;   -- already recorded, perhaps since refunded
  insert into public.enrolments (user_id) values (p_user)
    on conflict (user_id) do update set revoked_at = null;
end $$;

-- A full refund ends the place, unless the carer also holds another payment.
create function public.record_refund(p_intent text) returns boolean
  language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  update public.payments set refunded_at = coalesce(refunded_at, now())
    where stripe_payment_intent = p_intent returning user_id into u;
  if not found then return false; end if;
  update public.enrolments set revoked_at = now()
    where user_id = u and revoked_at is null
      and not exists (select 1 from public.payments where user_id = u and refunded_at is null);
  return true;
end $$;

-- Access rules.
alter table public.admins        enable row level security;
alter table public.registrations enable row level security;
alter table public.payments      enable row level security;
alter table public.enrolments    enable row level security;
alter table public.consents      enable row level security;
alter table public.questions     enable row level security;
alter table public.surveys       enable row level security;
alter table public.answers       enable row level security;
alter table public.feedback      enable row level security;

-- Take away Supabase's default grants, then give back only what is needed.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.is_enrolled(), public.has_consent(text),
  public.is_open_survey(uuid), public.submit_survey(text), public.sponsor_totals() to authenticated;
grant execute on function public.user_id_for_email(text), public.record_refund(text),
  public.record_payment(uuid, text, text, text, integer, text) to service_role;

grant select on public.registrations, public.payments, public.enrolments, public.consents, public.questions,
  public.surveys, public.answers, public.feedback to authenticated;
grant insert (purpose, wording) on public.consents to authenticated;
grant update (withdrawn_at) on public.consents to authenticated;
grant insert (stage) on public.surveys to authenticated;
grant insert, update on public.answers to authenticated;
grant insert (stage, helped_most, could_be_better, would_recommend, share_permission, share_wording)
  on public.feedback to authenticated;
grant update (share_withdrawn_at) on public.feedback to authenticated;
grant delete on public.registrations to authenticated;

create policy "admin reads sign-ups"   on public.registrations for select to authenticated using (public.is_admin());
create policy "admin deletes sign-ups" on public.registrations for delete to authenticated using (public.is_admin());

create policy "own or admin" on public.payments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "own or admin" on public.enrolments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "own"          on public.consents for select to authenticated using (user_id = auth.uid());
create policy "own, agree"   on public.consents for insert to authenticated with check (user_id = auth.uid());
create policy "own, withdraw" on public.consents for update to authenticated
  using (user_id = auth.uid() and withdrawn_at is null) with check (user_id = auth.uid());

create policy "paid carers read the statements" on public.questions for select to authenticated
  using (public.is_enrolled() or public.is_admin());

-- Individual answers are private to the carer. Admins do not get a rule here.
create policy "own" on public.surveys for select to authenticated using (user_id = auth.uid());
create policy "own, start" on public.surveys for insert to authenticated
  with check (user_id = auth.uid() and public.is_enrolled() and public.has_consent('store_answers'));
create policy "own" on public.answers for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_id and s.user_id = auth.uid()));
create policy "own, open survey" on public.answers for insert to authenticated
  with check (public.is_open_survey(survey_id));
create policy "own, open survey, change" on public.answers for update to authenticated
  using (public.is_open_survey(survey_id)) with check (public.is_open_survey(survey_id));

create policy "own or admin" on public.feedback for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "own, add" on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and public.is_enrolled());
create policy "own, stop sharing" on public.feedback for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
