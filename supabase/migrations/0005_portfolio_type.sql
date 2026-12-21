-- 0005_portfolio_type.sql
-- Lets the portfolio be filtered by project type. Run fifth, then run `npm run seed`
-- once more so the existing projects get their type.

alter table public.portfolio_projects
  add column if not exists project_type_id uuid references public.project_types (id);

create index if not exists portfolio_projects_type_idx on public.portfolio_projects (project_type_id);
