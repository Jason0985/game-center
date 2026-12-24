-- Wizard-Tabelle (Sammlung): Spielstand im Konto wie die anderen Werkzeuge
alter table public.user_app_state
  drop constraint if exists user_app_state_key_check,
  add constraint user_app_state_key_check
    check (key in ('paddle', 'arrival-planner', 'arrival-planner-train',
                   'tt-counter', 'tt-tournament', 'imposter-local', 'wizard'));
