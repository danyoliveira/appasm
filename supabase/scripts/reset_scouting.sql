-- ⚠️ RESET DO SCOUTING — apaga TODOS os dados de scouting, sem volta atrás.
--
-- Apaga: jogadores observados, relatórios, estados/shortlist e critérios.
-- NÃO toca em mais nada (plantel, jogos, preparações, notas, perfis…).
--
-- Como usar: Supabase Studio → SQL Editor → colar este ficheiro → Run.
-- Não é uma migração: nunca corre sozinho.
--
-- Depois do reset, a primeira vez que o coach abrir o Scouting os 4 critérios
-- iniciais (Técnico, Tático, Físico, Mental) são criados de novo
-- automaticamente — fica pronto a começar. Os critérios sugeridos voltam a
-- estar disponíveis no botão "Carregar critérios sugeridos".

begin;

truncate table
  public.scouting_player_tracking,
  public.scouting_reports,
  public.scouting_players,
  public.scouting_criteria;

commit;

-- Confirmação: deve dar 0 em todas as linhas.
select 'scouting_players' as tabela, count(*) as linhas from public.scouting_players
union all select 'scouting_reports', count(*) from public.scouting_reports
union all select 'scouting_player_tracking', count(*) from public.scouting_player_tracking
union all select 'scouting_criteria', count(*) from public.scouting_criteria;
