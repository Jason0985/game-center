-- Durak: Angreifer sagen selbst „Fertig“. Automatisch fertig ist nur noch, wer keine Karte mehr
-- hat oder wenn gar nichts mehr gelegt werden darf (Höchstzahl erreicht bzw. der Verteidiger
-- kann nicht mehr schlagen) – beides sieht jeder am Tisch. Früher galt auch als fertig, wer
-- keinen passenden Wert hatte; das verriet die Hand und beendete Angriffe von selbst.
create or replace function public._durak_settle(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_count integer;
  v_open integer;
  v_defender_hand integer;
  v_room boolean;
begin
  select * into game from public.durak_games where id = p_game_id;
  if game.status <> 'playing' or jsonb_array_length(game.table_cards) = 0 then
    return;
  end if;

  v_count := jsonb_array_length(game.table_cards);
  select count(*) into v_open
  from jsonb_array_elements(game.table_cards) as e where e -> 'd' = 'null'::jsonb or not (e ? 'd');
  select hand_count into v_defender_hand
  from public.durak_players where game_id = p_game_id and seat = game.defender_seat;
  v_room := v_count < game.bout_limit and (game.taking or v_open < v_defender_hand);

  update public.durak_games g
  set passed = g.passed || coalesce((
    select array_agg(p.seat order by p.seat)
    from public.durak_players p
    where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
      and p.seat <> game.defender_seat and not (p.seat = any (game.passed))
      and (not v_room or p.hand_count = 0)
  ), '{}')
  where g.id = p_game_id
  returning * into game;

  if (game.taking or v_open = 0)
     and not exists (
       select 1 from public.durak_players p
       where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
         and p.seat <> game.defender_seat and not (p.seat = any (game.passed))) then
    perform public._durak_end_bout(p_game_id);
  end if;
end;
$$;
