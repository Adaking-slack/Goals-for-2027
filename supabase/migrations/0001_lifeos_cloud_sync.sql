-- =============================================================================
-- LifeOS Cloud Sync Schema, Row Level Security, RPCs & Private Media Storage
-- =============================================================================
-- Run this entire file in the Supabase SQL Editor (Dashboard -> SQL Editor).
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS).

-- 1. Core central sync table holding all 52 LifeOS collections per user
create table if not exists public.lifeos_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id text not null,
  payload jsonb not null default '{}'::jsonb,
  version bigint not null default 1,
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  device_id text,
  primary key (user_id, table_name, record_id),
  constraint lifeos_records_table_name_check check (
    table_name in (
      'appSettings',
      'contentItems', 'contentCategories', 'contentCustomOptions',
      'weeklyPlans', 'performanceRecords', 'contentReferences', 'referenceCollections',
      'goals', 'goalCategories', 'goalObjectives', 'goalMilestones',
      'tasks', 'goalReviews', 'goalProgressHistory',
      'moodBoards', 'moodBoardCategories', 'moodBoardItems', 'moodBoardCollections',
      'incomeRecords', 'incomeSources', 'incomeCategories', 'incomeTargets', 'incomePayments',
      'habits', 'habitCategories', 'habitRoutines', 'habitLogs', 'habitChallenges', 'habitReviews',
      'careerProfile', 'careerGoals', 'careerSkills', 'careerSkillCategories',
      'careerCourses', 'careerCertifications', 'careerProjects', 'careerNetworking',
      'careerMilestones', 'jobApplications', 'careerRecruitmentStages',
      'academicProfiles', 'academicExams', 'academicStudySessions', 'academicResources',
      'careerNotes', 'careerNoteCategories',
      'journalEntries', 'journalCategories', 'randomNotes', 'randomNoteCategories', 'books'
    )
  )
);

-- Fast incremental sync pulls by user + updated_at
create index if not exists lifeos_records_user_updated_idx
  on public.lifeos_records (user_id, updated_at asc);

create index if not exists lifeos_records_user_table_idx
  on public.lifeos_records (user_id, table_name)
  where deleted_at is null;

-- 2. Conflict log preserving both versions when two devices edit offline concurrently
create table if not exists public.lifeos_conflicts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id text not null,
  local_payload jsonb,
  local_deleted boolean not null default false,
  cloud_payload jsonb,
  cloud_deleted boolean not null default false,
  base_version bigint,
  cloud_version bigint not null,
  device_id text,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('local', 'cloud', 'duplicate'))
);

create index if not exists lifeos_conflicts_user_open_idx
  on public.lifeos_conflicts (user_id, detected_at desc)
  where resolved_at is null;

-- 3. Automatic Row Level Security (strict per-user isolation)
alter table public.lifeos_records enable row level security;
alter table public.lifeos_conflicts enable row level security;

drop policy if exists "lifeos_records_select_own" on public.lifeos_records;
create policy "lifeos_records_select_own"
  on public.lifeos_records for select
  using (auth.uid() = user_id);

drop policy if exists "lifeos_records_insert_own" on public.lifeos_records;
create policy "lifeos_records_insert_own"
  on public.lifeos_records for insert
  with check (auth.uid() = user_id);

drop policy if exists "lifeos_records_update_own" on public.lifeos_records;
create policy "lifeos_records_update_own"
  on public.lifeos_records for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "lifeos_records_delete_own" on public.lifeos_records;
create policy "lifeos_records_delete_own"
  on public.lifeos_records for delete
  using (auth.uid() = user_id);

drop policy if exists "lifeos_conflicts_select_own" on public.lifeos_conflicts;
create policy "lifeos_conflicts_select_own"
  on public.lifeos_conflicts for select
  using (auth.uid() = user_id);

drop policy if exists "lifeos_conflicts_insert_own" on public.lifeos_conflicts;
create policy "lifeos_conflicts_insert_own"
  on public.lifeos_conflicts for insert
  with check (auth.uid() = user_id);

drop policy if exists "lifeos_conflicts_update_own" on public.lifeos_conflicts;
create policy "lifeos_conflicts_update_own"
  on public.lifeos_conflicts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "lifeos_conflicts_delete_own" on public.lifeos_conflicts;
create policy "lifeos_conflicts_delete_own"
  on public.lifeos_conflicts for delete
  using (auth.uid() = user_id);

-- 4. Atomic optimistic-concurrency UPSERT RPC
--    Never silently overwrites a newer cloud version edited on another device.
create or replace function public.lifeos_upsert_record(
  p_table_name text,
  p_record_id text,
  p_payload jsonb,
  p_base_version bigint default null,
  p_client_updated_at timestamptz default now(),
  p_device_id text default null,
  p_force boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.lifeos_records%rowtype;
  v_conflict_id uuid;
  v_next_version bigint;
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into v_existing
  from public.lifeos_records
  where user_id = v_user_id
    and table_name = p_table_name
    and record_id = p_record_id
  for update;

  if not found then
    insert into public.lifeos_records (
      user_id, table_name, record_id, payload, version,
      client_updated_at, updated_at, deleted_at, device_id
    )
    values (
      v_user_id, p_table_name, p_record_id, coalesce(p_payload, '{}'::jsonb), 1,
      coalesce(p_client_updated_at, v_now), v_now, null, p_device_id
    );

    return jsonb_build_object(
      'status', 'ok',
      'version', 1,
      'updated_at', v_now,
      'deleted_at', null
    );
  end if;

  -- If the payload is already identical and not deleted, converge cleanly without bumping.
  if v_existing.deleted_at is null and v_existing.payload = coalesce(p_payload, '{}'::jsonb) then
    return jsonb_build_object(
      'status', 'ok',
      'version', v_existing.version,
      'updated_at', v_existing.updated_at,
      'deleted_at', null
    );
  end if;

  -- Detect concurrent edit from another device (base_version mismatch).
  if not p_force
     and p_base_version is not null
     and v_existing.version <> p_base_version
     and coalesce(v_existing.device_id, '') <> coalesce(p_device_id, '') then
    insert into public.lifeos_conflicts (
      user_id, table_name, record_id,
      local_payload, local_deleted,
      cloud_payload, cloud_deleted,
      base_version, cloud_version, device_id
    )
    values (
      v_user_id, p_table_name, p_record_id,
      p_payload, false,
      v_existing.payload, (v_existing.deleted_at is not null),
      p_base_version, v_existing.version, p_device_id
    )
    returning id into v_conflict_id;

    return jsonb_build_object(
      'status', 'conflict',
      'conflict_id', v_conflict_id,
      'cloud_version', v_existing.version,
      'cloud_updated_at', v_existing.updated_at,
      'cloud_payload', v_existing.payload,
      'cloud_deleted', (v_existing.deleted_at is not null)
    );
  end if;

  v_next_version := v_existing.version + 1;

  update public.lifeos_records
  set payload = coalesce(p_payload, '{}'::jsonb),
      version = v_next_version,
      client_updated_at = coalesce(p_client_updated_at, v_now),
      updated_at = v_now,
      deleted_at = null,
      device_id = p_device_id
  where user_id = v_user_id
    and table_name = p_table_name
    and record_id = p_record_id;

  return jsonb_build_object(
    'status', 'ok',
    'version', v_next_version,
    'updated_at', v_now,
    'deleted_at', null
  );
end;
$$;

-- 5. Atomic optimistic-concurrency DELETE (soft tombstone) RPC
create or replace function public.lifeos_delete_record(
  p_table_name text,
  p_record_id text,
  p_base_version bigint default null,
  p_client_updated_at timestamptz default now(),
  p_device_id text default null,
  p_force boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.lifeos_records%rowtype;
  v_conflict_id uuid;
  v_next_version bigint;
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into v_existing
  from public.lifeos_records
  where user_id = v_user_id
    and table_name = p_table_name
    and record_id = p_record_id
  for update;

  if not found then
    insert into public.lifeos_records (
      user_id, table_name, record_id, payload, version,
      client_updated_at, updated_at, deleted_at, device_id
    )
    values (
      v_user_id, p_table_name, p_record_id, '{}'::jsonb, 1,
      coalesce(p_client_updated_at, v_now), v_now, v_now, p_device_id
    );

    return jsonb_build_object(
      'status', 'ok',
      'version', 1,
      'updated_at', v_now,
      'deleted_at', v_now
    );
  end if;

  if v_existing.deleted_at is not null then
    return jsonb_build_object(
      'status', 'ok',
      'version', v_existing.version,
      'updated_at', v_existing.updated_at,
      'deleted_at', v_existing.deleted_at
    );
  end if;

  if not p_force
     and p_base_version is not null
     and v_existing.version <> p_base_version
     and coalesce(v_existing.device_id, '') <> coalesce(p_device_id, '') then
    insert into public.lifeos_conflicts (
      user_id, table_name, record_id,
      local_payload, local_deleted,
      cloud_payload, cloud_deleted,
      base_version, cloud_version, device_id
    )
    values (
      v_user_id, p_table_name, p_record_id,
      null, true,
      v_existing.payload, false,
      p_base_version, v_existing.version, p_device_id
    )
    returning id into v_conflict_id;

    return jsonb_build_object(
      'status', 'conflict',
      'conflict_id', v_conflict_id,
      'cloud_version', v_existing.version,
      'cloud_updated_at', v_existing.updated_at,
      'cloud_payload', v_existing.payload,
      'cloud_deleted', false
    );
  end if;

  v_next_version := v_existing.version + 1;

  update public.lifeos_records
  set version = v_next_version,
      client_updated_at = coalesce(p_client_updated_at, v_now),
      updated_at = v_now,
      deleted_at = v_now,
      device_id = p_device_id
  where user_id = v_user_id
    and table_name = p_table_name
    and record_id = p_record_id;

  return jsonb_build_object(
    'status', 'ok',
    'version', v_next_version,
    'updated_at', v_now,
    'deleted_at', v_now
  );
end;
$$;

grant execute on function public.lifeos_upsert_record(text, text, jsonb, bigint, timestamptz, text, boolean) to authenticated;
grant execute on function public.lifeos_delete_record(text, text, bigint, timestamptz, text, boolean) to authenticated;

-- 6. Enable Realtime publication for instant cross-device updates
alter publication supabase_realtime add table public.lifeos_records;

-- 7. Private Storage bucket for Mood Board images, attachments, screenshots & book covers
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lifeos-media',
  'lifeos-media',
  false,
  10485760, -- 10 MB per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

-- Storage RLS: users can only read/upload/update/delete files under their own "{auth.uid()}/..." prefix
drop policy if exists "lifeos_media_select_own" on storage.objects;
create policy "lifeos_media_select_own"
  on storage.objects for select
  using (
    bucket_id = 'lifeos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "lifeos_media_insert_own" on storage.objects;
create policy "lifeos_media_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'lifeos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "lifeos_media_update_own" on storage.objects;
create policy "lifeos_media_update_own"
  on storage.objects for update
  using (
    bucket_id = 'lifeos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'lifeos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "lifeos_media_delete_own" on storage.objects;
create policy "lifeos_media_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'lifeos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
