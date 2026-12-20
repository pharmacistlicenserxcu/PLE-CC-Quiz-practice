-- Report Quiz Supabase-first schema (v341.19)
-- RLS is enabled with NO anon/authenticated policies.
-- All browser and GAS worker access goes through the `report-admin` Edge Function
-- using SUPABASE_SERVICE_ROLE_KEY.

create table if not exists public.report_quiz_issues (
  report_id text primary key,
  bank text not null check (bank in ('CC', 'IP', 'PC', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5')),
  top_tag text not null check (top_tag in ('CC', 'IP', 'PC', 'CLASSROOM')),
  course_code text not null default '',
  sheet_row integer,
  reported_at_ms bigint not null default 0,
  timestamp_text text not null default '',
  reporter text not null default '',
  category text not null default '',
  question_id text not null default '',
  issue_type text not null default '',
  student_detail text not null default '',
  current_exam_snippet text not null default '',
  ai_diagnosis text not null default '',
  ai_proposed_case_context text not null default '',
  ai_proposed_question text not null default '',
  ai_proposed_choices text not null default '',
  ai_proposed_answer text not null default '',
  ai_proposed_explanation text not null default '',
  ai_proposed_target_sheet text not null default '',
  ai_proposed_topic_subtopic text not null default '',
  ai_proposed_track text not null default '',
  ai_full_payload_json jsonb not null default '{}'::jsonb,
  topic_m text not null default '',
  subtopic_n text not null default '',
  change_summary text not null default '',
  proposed_preview text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'manual', 'applied')),
  applied_log text not null default '',
  reviewed_by text not null default '',
  reviewed_at_text text not null default '',
  review_note text not null default '',
  sync_state text not null default 'synced'
    check (sync_state in ('synced', 'pending_push', 'syncing', 'error')),
  sync_error text not null default '',
  sync_attempts integer not null default 0,
  last_synced_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_rqi_scope_status_time
  on public.report_quiz_issues (top_tag, bank, status, reported_at_ms desc);

create index if not exists idx_rqi_top_time
  on public.report_quiz_issues (top_tag, reported_at_ms desc);

create index if not exists idx_rqi_sync_state
  on public.report_quiz_issues (sync_state)
  where sync_state in ('pending_push', 'syncing', 'error');

create table if not exists public.report_admin_audit (
  id bigserial primary key,
  report_id text not null,
  bank text not null,
  action text not null,
  actor text not null default '',
  note text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_raa_report_created
  on public.report_admin_audit (report_id, created_at desc);

create table if not exists public.report_sync_jobs (
  id bigserial primary key,
  report_id text not null,
  bank text not null,
  job_type text not null check (job_type in ('status_update')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'done', 'error')),
  attempts integer not null default 0,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists idx_rsj_status_created
  on public.report_sync_jobs (status, created_at asc)
  where status in ('pending', 'processing');

-- Lock down all 3 tables (Edge Function uses service_role key).
alter table public.report_quiz_issues enable row level security;
alter table public.report_admin_audit enable row level security;
alter table public.report_sync_jobs enable row level security;

revoke all on table public.report_quiz_issues from anon, authenticated;
revoke all on table public.report_admin_audit from anon, authenticated;
revoke all on table public.report_sync_jobs from anon, authenticated;
revoke all on sequence public.report_admin_audit_id_seq from anon, authenticated;
revoke all on sequence public.report_sync_jobs_id_seq from anon, authenticated;
