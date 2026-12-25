-- Einsatz auf drei Zahlen an der Null (d:1 = 0/1/2, d:2 = 0/2/3), zahlt 11:1. Die Serie 0/2/3 der
-- Rennbahn braucht ihn.
create or replace function public._roulette_numbers(p_key text)
returns smallint[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  a integer;
  b integer;
  parts text[];
begin
  if p_key = 'red' then
    return '{1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}';
  elsif p_key = 'black' then
    return '{2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35}';
  elsif p_key in ('even', 'odd', 'low', 'high') then
    return array(select n::smallint from generate_series(1, 36) n
                 where case p_key when 'even' then n % 2 = 0 when 'odd' then n % 2 = 1
                                  when 'low' then n <= 18 else n >= 19 end);
  end if;

  parts := regexp_match(p_key, '^(n|s|t|c|l|d|doz|col):([0-9]{1,2})(?:-([0-9]{1,2}))?$');
  if parts is null then
    return null;
  end if;
  a := parts[2]::integer;
  b := parts[3]::integer;

  if parts[1] = 'n' and b is null and a between 0 and 36 then
    return array[a::smallint];
  elsif parts[1] = 's' and b is not null
        and ((a between 1 and 33 and b = a + 3)
             or (a between 1 and 35 and b = a + 1 and a % 3 <> 0)
             or (a = 0 and b between 1 and 3)) then
    return array[a::smallint, b::smallint];
  elsif parts[1] = 't' and b is null and a between 1 and 34 and a % 3 = 1 then
    return array[a, a + 1, a + 2]::smallint[];
  elsif parts[1] = 'd' and b is null and a between 1 and 2 then
    return array[0, a, a + 1]::smallint[];
  elsif parts[1] = 'c' and b is null and a between 1 and 32 and a % 3 <> 0 then
    return array[a, a + 1, a + 3, a + 4]::smallint[];
  elsif parts[1] = 'l' and b is null and a between 1 and 31 and a % 3 = 1 then
    return array(select n::smallint from generate_series(a, a + 5) n);
  elsif parts[1] = 'doz' and b is null and a between 1 and 3 then
    return array(select n::smallint from generate_series(a * 12 - 11, a * 12) n);
  elsif parts[1] = 'col' and b is null and a between 1 and 3 then
    return array(select n::smallint from generate_series(a, 36, 3) n);
  end if;
  return null;
end;
$$;
