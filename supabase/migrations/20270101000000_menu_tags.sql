-- Backend-only tags on each menu drink (base, flavor, format), e.g. {matcha,strawberry,cream,latte}.
-- Hidden from the app: signed-in users may read only the columns below, never tags.
alter table public.menu_items add column tags text[] not null default '{}';

revoke select on public.menu_items from anon, authenticated;
grant select (id, brand, section, name, price, sort, checked_on) on public.menu_items to authenticated;

-- Guesses tags from the drink and section name. Hand fixes win: the trigger only fills empty tags.
-- shortcut: keyword rules, so odd names (e.g. Shizu's "Yugen") get few or no tags; fix those by hand.
create function public.menu_tags(n text, s text) returns text[]
language sql immutable set search_path = '' as $$
  with b as (
    select array_remove(array[
      -- base drink
      case when n ~* 'hojicha|hōjicha|houjicha' or (s ~* 'hojicha' and n !~* 'matcha|coffee|espresso') then 'hojicha' end,
      case when n ~* 'matcha|usucha|koicha|matchanese|okumidori|samidori|yabukita|gokou|kirari|kyoken|narino'
        or (s ~* 'matcha|u&ucha|cultivar|regional blend' and s !~* 'hojicha|genmai' and n !~* 'hojicha|houjicha|coffee|espresso|chocolate|\mtea\M|soda|juice|taro|latte|americano|genmai')
        then 'matcha' end,
      case when n ~* 'espresso|americano|cappuccino|capuccino|cortado|flat white|mocha|macchiato|brew|pour ?over|piccolo|long black|coffee|kape|kohi|affogato|lungo|gibraltar|v60|chemex|aerocano|dirty|\mduet\M|shakerato|bombon|beans|\mspro\M|caffe|café|iced black|straight black|classic white|plant based white|double white|\mviet|zestpresso|espressoda|fizzpresso|java|flight|filter|tokyo drip|sitio|hulia|balutakay|barako|\mmagic\M|cold black|big black cup|mont blanc|milk brew'
        or (n ~* '\mlatte' and n !~* 'matcha|hojicha|houjicha|\mube\M|chai|genmai|wakoucha|strawberr|choco|cocoa|tablea|red velvet|turmeric|beetroot|malunggay|multigrain|golden|sweet potato|melon|milo|taro|horchata|sesame|amazake|jersey|lila')
        or (s ~* 'coffee|espresso|kape|kohi|brew|black|white|guest beans|filter|pour' and s !~* 'non|not|hindi|un-|beyond' and n !~* 'matcha|hojicha|chocolate|choco|milk|smoothie|shake|soda|\mtea|horchata|juice|lemon')
        then 'coffee' end,
      case when n ~* '\mube\M|\mlila\M|purple sweet potato' then 'ube' end,
      case when n ~* 'taro' then 'taro' end,
      case when n ~* 'choco|cocoa|tablea|tsokolat|sikwate|mocha|champorado|nutella|milo|cacao' then 'chocolate' end,
      case when n ~* 'horchata|oatchata|oddchata' then 'horchata' end,
      case when n ~* '\mteas?\M|sencha|genmai|wakoucha|mugicha|azukicha|chamomile|oolong|cascara|london fog|rooibos|tisane|english breakfast|roselle|jasmine|osmanthus|four fruit|burstea|earl grey|chai'
        or s ~* '^(hot |iced |brewed |artisan |organic |hot organic )?teas?$|tisane|tea bar|shaken tea|fruit tea' then 'tea' end,
      case when n ~* 'chai' then 'chai' end,
      case when n ~* 'earl grey|london fog|\mberg' then 'earl_grey' end,
      case when n ~* 'genmai' then 'genmaicha' end,
      case when n ~* 'milk ?tea|thai tea' or s ~* 'milk tea' then 'milk_tea' end,
      -- fruit
      case when n ~* 'strawberr|ichigo|clichigo' then 'strawberry' end,
      case when n ~* 'mango' then 'mango' end,
      case when n ~* 'banana' then 'banana' end,
      case when n ~* 'peach|\mmomo\M' then 'peach' end,
      case when n ~* 'lychee' then 'lychee' end,
      case when n ~* '\mcoco(?!a)|buko' then 'coconut' end,
      case when n ~* 'blueberr|raspberr|mixed berr|\mberr|very jelly|merry berry' then 'berry' end,
      case when n ~* 'lemon|\mlime|yuzu|orange|calamansi|kalamansi|citrus|citron|yuja|grapefruit|kumquat|dalandan|\moj\M' then 'citrus' end,
      case when n ~* 'apple' then 'apple' end,
      case when n ~* 'grape|kyoho' then 'grape' end,
      case when n ~* 'passion' then 'passion_fruit' end,
      case when n ~* 'guava|bayabas' then 'guava' end,
      case when n ~* 'melon|midori' then 'melon' end,
      case when n ~* 'pineapple' then 'pineapple' end,
      case when n ~* 'avocado' then 'avocado' end,
      -- flavor
      case when n ~* 'sea ?salt|salted|seasalt|himalayan|soulty' then 'sea_salt' end,
      case when n ~* 'caramel|karamel|toffee|butterscotch|caramiso|brul[eé]e' then 'caramel' end,
      case when n ~* 'vanilla' then 'vanilla' end,
      case when n ~* 'honey|manuka' then 'honey' end,
      case when n ~* 'brown sugar|muscovado|palm sugar|kuromitsu|arnibal|black honey|\mbs\M' then 'brown_sugar' end,
      case when n ~* 'maple' then 'maple' end,
      case when n ~* 'pistachio' then 'pistachio' end,
      case when n ~* 'hazelnut|almond|peanut|chocnut|nutella' then 'nutty' end,
      case when n ~* 'sesame|goma' then 'sesame' end,
      case when n ~* 'biscoff|cookie butter|lotus' then 'biscoff' end,
      case when n ~* 'oreo|cookie|kukki|cookies' then 'cookies' end,
      case when n ~* 'cereal' then 'cereal' end,
      case when n ~* 'kinako' then 'kinako' end,
      case when n ~* 'miso|caramiso' then 'miso' end,
      case when n ~* 'cheese|chizu|queso' then 'cheese' end,
      case when n ~* 'cinnamon' then 'cinnamon' end,
      case when n ~* 'ginger' then 'ginger' end,
      case when n ~* '\mmint' then 'mint' end,
      case when n ~* 'pandan' then 'pandan' end,
      case when n ~* 'sakura|\mrose\M|lavender|butterfly pea|hibiscus|osmanthus|jasmine' then 'floral' end,
      case when n ~* 'cream|cloud|foam|einspanner|eispanner|spanner|kumo|ulap' then 'cream' end,
      case when n ~* 'banana pudding|tres leches|tiramis|cheesecake|creme brulee|crème brûlée|red velvet|s''mores|polvoron|mango sticky|leche flan|dango|halaya|pie\M' then 'dessert' end,
      -- format
      case when n ~* '\mlatte' then 'latte' end,
      case when n ~* 'spritz' then 'spritz' end,
      case when n ~* 'soda|spritz|sparkl|fizz|tonic|\made\M|cola|\mpop\M|refresher|yuja|highball|fizzpresso|espressoda' then 'soda' end,
      case when n ~* 'lemonade|limeade|lemonada' then 'lemonade' end,
      case when n ~* 'shake\M|milkshake|yardshake' then 'shake' end,
      case when n ~* 'smoothie|smoochie' then 'smoothie' end,
      case when n ~* 'frapp|ice blended|frozen|slush|freeze|hibeanccino|crush' or s ~* 'frapp|ice blended' then 'frappe' end,
      case when n ~* 'float|affogato' then 'float' end,
      case when n ~* 'cold ?brew|coldbrew|cold black|nitro|bottled' or s ~* 'cold brew' then 'cold_brew' end,
      case when n ~* 'pour ?over|v60|chemex|hand ?brew|filter|drip|manual brew|brew of the day' then 'pour_over' end,
      case when n ~* 'dirty' then 'dirty' end,
      case when n ~* 'juice|ginger shot' then 'juice' end,
      case when n ~* 'yogurt|yoghurt|yakult' then 'yogurt' end,
      case when n ~* '\moat|oatmilk' then 'oat' end,
      case when n ~* 'margarita|amaretto|aperol|\mgin\M|highball|martini|irish|\mrum\M|sake|bellini|rossini|sangria|beer|cerveza|wine|stout|umeshu|by some love|palm tree|boondocks'
        or s ~* 'cocktail|beer|wine|sangria|spritzers' then 'alcohol' end
    ], null) t
  )
  select array(select distinct x from unnest(
    t || case when 'tea' = any(t) and t && array['strawberry','mango','peach','lychee','berry','citrus','apple','grape','passion_fruit','guava','pineapple'] and not t && array['milk_tea','matcha','hojicha'] then array['fruit_tea'] else '{}' end
  ) x order by 1) from b
$$;
revoke execute on function public.menu_tags(text, text) from public, anon, authenticated;

create function public.menu_items_fill_tags() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.tags = '{}' then new.tags := public.menu_tags(new.name, new.section); end if;
  return new;
end $$;
revoke execute on function public.menu_items_fill_tags() from public, anon, authenticated;
create trigger menu_items_fill_tags before insert or update of name, section on public.menu_items
  for each row execute function public.menu_items_fill_tags();

update public.menu_items set tags = public.menu_tags(name, section);
