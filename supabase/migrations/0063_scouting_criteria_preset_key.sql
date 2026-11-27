-- Criteria that come from the app (the four starting ones and the suggested
-- set) carry a preset key, so their name is shown in the viewer's language
-- instead of the Portuguese one stored in `name`. Renaming a criterion makes
-- it the coach's own: the key is cleared and `name` is shown as typed.
alter table public.scouting_criteria add column if not exists preset_key text;

update public.scouting_criteria c
set preset_key = p.key
from (values
  ('Técnico', 'technical'),
  ('Tático', 'tactical'),
  ('Físico', 'physical'),
  ('Mental', 'mental'),
  ('Receção e primeiro toque', 'first_touch'),
  ('Passe', 'passing'),
  ('Condução', 'dribbling'),
  ('1x1 ofensivo', 'one_v_one'),
  ('Cruzamento', 'crossing'),
  ('Finalização', 'finishing'),
  ('Jogo aéreo', 'aerial'),
  ('Defesas e reflexos', 'shot_stopping'),
  ('Saídas a cruzamentos', 'claiming_crosses'),
  ('Jogo de pés', 'distribution'),
  ('Posicionamento', 'positioning'),
  ('Leitura de jogo', 'game_reading'),
  ('Comportamento sem bola', 'off_ball'),
  ('Reação à perda', 'counter_press'),
  ('Movimentos de rutura', 'runs_in_behind'),
  ('Velocidade', 'pace'),
  ('Resistência', 'stamina'),
  ('Força nos duelos', 'strength'),
  ('Agilidade', 'agility'),
  ('Concentração', 'concentration'),
  ('Tomada de decisão', 'decision_making'),
  ('Personalidade e liderança', 'leadership'),
  ('Agressividade competitiva', 'competitiveness')
) as p(name, key)
where c.preset_key is null and c.name = p.name;
