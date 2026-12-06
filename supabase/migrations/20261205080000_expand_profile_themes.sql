alter table public.profiles
  drop constraint profiles_theme_check,
  add constraint profiles_theme_check check (theme in ('system', 'light', 'dark', 'blue', 'warm'));
