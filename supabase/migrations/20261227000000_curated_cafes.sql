-- Curated Metro Manila cafes (docs/CAFES_REVIEW.md): 106 branches of 38 cafes.
-- Name is the cafe's own name from our research; pin and area come from OpenStreetMap (the cafe itself, or the mall
-- or building the branch is in). From Google only the place ID is stored, as its terms allow.
-- Rows that already exist (same OSM or Google ID) are updated, never replaced, so sips and favorites stay attached.
-- shortcut: branches without a trustworthy OSM pin are left out (listed in CAFES_REVIEW.md); add them once checked.
create temporary table seed_spots (brand text, name text, area text, lat double precision, lng double precision, osm_id text, google_place_id text) on commit drop;
insert into seed_spots values
  ('habitual-coffee', 'Habitual Coffee', 'Salcedo Village, Makati', 14.5593980, 121.0226688, 'N6006451997', 'ChIJizcxTBDIlzMRZQfL7BgBTmU'),
  ('single-origin', 'Single Origin', 'Makati', 14.5531619, 121.0223198, 'N13461706510', 'ChIJGY4aDBDJlzMRdcxDEx4b2S4'),
  ('the-curator', 'The Curator', 'Legazpi Village, Makati', 14.5543777, 121.0181983, 'N3678117064', 'ChIJT8uxiaXJlzMRex8lcbZkUrk'),
  ('tobys-estate', 'Toby''s Estate', 'Salcedo Village, Makati', 14.5603590, 121.0250250, 'N2763409345', 'ChIJw1sBAQfJlzMREVfQhTPdPGA'),
  ('wildflour', 'Wildflour', 'Salcedo Village, Makati', 14.5602209, 121.0248181, 'N3266669761', 'ChIJnV9DVQbJlzMRdzngNQ-Bu2k'),
  ('yardstick', 'Yardstick Coffee', 'Legazpi Village, Makati', 14.5567546, 121.0172771, 'N2655955664', 'ChIJzYhojg7JlzMReOOd-mRcuU8'),
  ('caravan-black-coffee', 'Caravan Black Coffee', 'BGC, Taguig', 14.5501911, 121.0466658, 'N4662168897', 'ChIJKaWZIvDIlzMRQ0qtzVgts-g'),
  ('elephant-grounds', 'Elephant Grounds', 'BGC, Taguig', 14.5517783, 121.0462437, 'N7042780385', 'ChIJP6X-DNLJlzMRfW1roXNCb1M'),
  ('key-coffee', 'Key Coffee', 'BGC, Taguig', 14.5578322, 121.0525880, 'N10922183305', 'ChIJHUK6sEfJlzMRU80-FQBgQkg'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Taguig', 14.5051815, 121.0440936, 'N14221907001', 'ChIJszEvbQDPlzMR-mhUPuDiFsA'),
  ('mamonaku-kohi', 'Mamonaku Kohi', 'Maginhawa, Quezon City', 14.6519844, 121.0625295, 'N10758553621', 'ChIJ6c8QkfW3lzMREevwnsqU3Uc'),
  ('sweetbread', 'Sweetbread', 'Katipunan, Quezon City', 14.6363797, 121.0728957, 'N11946390826', 'ChIJBT05fXW3lzMRqtqvHbG1C8I'),
  ('x-wave-specialty-coffee', 'X Wave Specialty Coffee', 'Maginhawa, Quezon City', 14.6466628, 121.0579356, 'N13731447636', 'ChIJS-jlLgC3lzMR0lUhfp4ZgLU'),
  ('la-cathedral-cafe', 'La Cathedral Cafe', 'Intramuros, Manila', 14.5912312, 120.9741211, 'N6794128986', 'ChIJVaDZiEPLlzMRHBX8KlZjKBQ'),
  ('papakape', 'Papakape', 'Intramuros, Manila', 14.5946562, 120.9697355, 'N12583335679', 'ChIJczj8XdLLlzMR2DBkhGaCPmo'),
  ('sun-cafe', 'Sun Cafe', 'Binondo, Manila', 14.5999487, 120.9748068, 'N13575331476', 'ChIJzTYItV_LlzMRySNS1cnjs2I'),
  ('the-den', 'The Den', 'Escolta, Manila', 14.5987907, 120.9792011, 'N5558725558', 'ChIJV8q4GxvKlzMRnjt6wydJKNo'),
  ('habagat', 'Habagat', 'Kapitolyo, Pasig', 14.5743802, 121.0604988, 'N10586195961', 'ChIJYZhLyr6_lzMR2XqJ3reJIFU'),
  ('resonate-coffee', 'Resonate Coffee', 'Marikina', 14.6503360, 121.1127491, 'N9995991471', 'ChIJkcUA7jm5lzMRMGcfdqlkHbQ'),
  ('alch3mist-coffee', 'Alch3mist Coffee', 'BF Homes, Parañaque', 14.4461357, 121.0212585, 'N8873818347', 'ChIJ-22hy9nPlzMRXSlSFp7Wwvs'),
  ('carpe-diem', 'Carpe Diem', 'BF Homes, Parañaque', 14.4478190, 121.0198325, 'N8873739219', 'ChIJebanBSXOlzMRUSmgUmWR_iM'),
  ('the-black-bean', 'The Black Bean', 'BF Homes, Parañaque', 14.4445687, 121.0156828, 'W1137572923', 'ChIJcV6JdtrPlzMRVf_LGsmatwE'),
  ('exchange-alley', 'Exchange Alley', 'Alabang, Muntinlupa', 14.4231822, 121.0267227, 'N5105889520', 'ChIJoZONs87RlzMR29P78gf_sg4'),
  ('harlan-and-holden-coffee', 'Harlan + Holden Coffee', 'Makati', 14.5531682, 121.0215965, null, 'ChIJbazbVgXJlzMR47v2cg1ii6Y'),
  ('harlan-and-holden-coffee', 'Harlan + Holden Coffee', 'Rockwell, Makati', 14.5648183, 121.0365184, null, 'ChIJu9SvV-nJlzMRX8TriBAc71U'),
  ('harlan-and-holden-coffee', 'Harlan + Holden Coffee', 'Ortigas, Pasig', 14.5813954, 121.0550906, null, 'ChIJ4-283KLJlzMRgD6_sonVfaA'),
  ('harlan-and-holden-coffee', 'Harlan + Holden Coffee', 'North EDSA, Quezon City', 14.6526960, 121.0331525, null, 'ChIJlxfQu9a3lzMRAE9uza2tFsw'),
  ('single-origin', 'Single Origin', 'Mall of Asia, Pasay', 14.5326526, 120.9822378, 'N11248508165', 'ChIJ3zQV08LJlzMRoUlBUIwEO8I'),
  ('single-origin', 'Single Origin', 'North EDSA, Quezon City', 14.6519646, 121.0358188, null, 'ChIJwc64_Oy3lzMRgPyAe-h29Cg'),
  ('single-origin', 'Single Origin', 'Kapitolyo, Pasig', 14.5751410, 121.0634716, null, 'ChIJ3xdWe37JlzMR4Pb0W7t-dsc'),
  ('single-origin', 'Single Origin', 'Eastwood, Quezon City', 14.5929114, 121.0810182, null, 'ChIJDUN1MADHlzMRrPwYlHWUhPI'),
  ('single-origin', 'Single Origin', 'Rockwell, Makati', 14.5660600, 121.0357477, 'N12294857701', 'ChIJFxPyhFTIlzMRrwv1hWFZrLo'),
  ('single-origin', 'Single Origin', 'San Juan', 14.6042696, 121.0337862, null, 'ChIJz9sOAB23lzMRp5DvmcVky_4'),
  ('single-origin', 'Single Origin', 'Eastwood, Quezon City', 14.6082257, 121.0796134, 'N14106553145', 'ChIJQ0ffAgC5lzMR93tDzlSKINI'),
  ('single-origin', 'Single Origin', 'BGC, Taguig', 14.5515688, 121.0493281, 'N2310932524', 'ChIJv7IidfHIlzMR3YoCiVpMwyg'),
  ('single-origin', 'Single Origin', 'Makati', 14.5520016, 121.0214536, 'N2785958712', 'ChIJMXid-DzJlzMR7_hWM2U8IGw'),
  ('tobys-estate', 'Toby''s Estate', 'Poblacion, Makati', 14.5656762, 121.0277624, null, 'ChIJHdkNfanJlzMR8S69QIB2GrI'),
  ('tobys-estate', 'Toby''s Estate', 'BGC, Taguig', 14.5527869, 121.0519263, 'N3676632656', 'ChIJbf6j4N_JlzMR8_s6GMkr83M'),
  ('tobys-estate', 'Toby''s Estate', 'BGC, Taguig', 14.5519321, 121.0474261, 'N4497859589', 'ChIJu62iEe3IlzMRYpayQ_YMg08'),
  ('tobys-estate', 'Toby''s Estate', 'Legazpi Village, Makati', 14.5546813, 121.0168619, 'N5480890050', 'ChIJnR0lDwDJlzMRcFlIcIX_fK0'),
  ('tobys-estate', 'Toby''s Estate', 'Ortigas, Pasig', 14.5879381, 121.0608845, 'N3868535670', 'ChIJq6r6uT_IlzMRGD0uPZE-RFA'),
  ('tobys-estate', 'Toby''s Estate', 'Ortigas, Pasig', 14.5811684, 121.0545492, 'N4096465749', 'ChIJq5C0QxfIlzMRve11q9GFhfI'),
  ('tobys-estate', 'Toby''s Estate', 'BGC, Taguig', 14.5497105, 121.0540031, 'N12780351506', 'ChIJmbLH-_DIlzMRBbB0RSIXS2k'),
  ('tobys-estate', 'Toby''s Estate', 'Legazpi Village, Makati', 14.5319073, 121.0224018, 'N6444248488', 'ChIJy-JKDA7JlzMRjrm1h0U-Ozk'),
  ('wildflour', 'Wildflour', 'Ortigas, Pasig', 14.5813954, 121.0550906, null, 'ChIJ1xINZADJlzMR9KEqTO5Pk2k'),
  ('wildflour', 'Wildflour', 'BGC, Taguig', 14.5575735, 121.0534340, 'N10922147003', 'ChIJg_6WH_DIlzMRMde3muWRcsA'),
  ('wildflour', 'Wildflour', 'Greenhills, San Juan', 14.6014847, 121.0477179, 'N4800235281', 'ChIJ4WeIh9i3lzMROCXy-F2W9CY'),
  ('wildflour', 'Wildflour', 'Makati', 14.5532414, 121.0231108, null, 'ChIJLTkMse3JlzMR3bcYSzmT78U'),
  ('wildflour', 'Wildflour', 'Ortigas, Pasig', 14.5852428, 121.0595064, 'N12028926339', 'ChIJ8SaY9xbIlzMRgLhuOnj18mY'),
  ('wildflour', 'Wildflour', 'BGC, Taguig', 14.5561684, 121.0543592, null, 'ChIJc-YqiPHJlzMRbqqLG8bc3Po'),
  ('wildflour', 'Wildflour', 'Rockwell, Makati', 14.5633598, 121.0370296, 'N5882023679', 'ChIJnWk_rlXIlzMRt0buoXfEgWk'),
  ('wildflour', 'Wildflour', 'Mall of Asia, Pasay', 14.5355652, 120.9827717, 'N11281607167', 'ChIJrcmHEAPLlzMRGUYAZsELAUw'),
  ('wildflour', 'Wildflour', 'Alabang, Muntinlupa', 14.4234674, 121.0297921, null, 'ChIJoebqnKDRlzMRkWMg5BtEXuM'),
  ('wildflour', 'Wildflour', 'Eastwood, Quezon City', 14.5929114, 121.0810182, null, 'ChIJC6NsRwDHlzMRRW81yJVYWQQ'),
  ('wildflour', 'Wildflour', 'Legazpi Village, Makati', 14.5557068, 121.0180917, 'N5297693375', 'ChIJE513VgDJlzMRQnpNVRZKIAs'),
  ('yardstick', 'Yardstick Coffee', 'McKinley Hill, Taguig', 14.5361072, 121.0446024, null, 'ChIJNf-2qIDJlzMR9PQ_HJHK7KQ'),
  ('yardstick', 'Yardstick Coffee', 'BGC, Taguig', 14.5455925, 121.0538079, null, 'ChIJAfhuOADJlzMRMZjgCoRwVJM'),
  ('yardstick', 'Yardstick Coffee', 'Ortigas, Pasig', 14.5851040, 121.0591464, null, 'ChIJK4k3Ua3JlzMRydCtED8nmro'),
  ('yardstick', 'Yardstick Coffee', 'Mall of Asia, Pasay', 14.5330285, 120.9822057, 'N11248508162', 'ChIJ09Rd5wLLlzMR9oWoxbo14A0'),
  ('yardstick', 'Yardstick Coffee', 'North EDSA, Quezon City', 14.6568410, 121.0303334, null, 'ChIJg2drPhu3lzMRZc6XqdfE9nw'),
  ('yardstick', 'Yardstick Coffee', 'Rockwell, Makati', 14.5633195, 121.0367196, null, 'ChIJdzNr3ivJlzMR4YKSBHuRPxY'),
  ('yardstick', 'Yardstick Coffee', 'San Juan', 14.5963206, 121.0384751, null, 'ChIJNSsZNADJlzMRawmYJPsw6ts'),
  ('yardstick', 'Yardstick Coffee', 'Eastwood, Quezon City', 14.5929114, 121.0810182, null, 'ChIJ7TarDgDHlzMRz6iicuuXr0A'),
  ('baristart', 'Baristart', 'Greenhills, San Juan', 14.6014654, 121.0487796, 'N13072128174', 'ChIJ4d-9a2G3lzMRuXmSlTSKgj0'),
  ('common-man-coffee-roasters', 'Common Man Coffee Roasters', 'Makati', 14.5565372, 121.0235931, 'N1068757292', 'ChIJkWGDeADJlzMREqFruOba6c8'),
  ('kaori', 'Kaori', 'Kapitolyo, Pasig', 14.5751410, 121.0634716, null, 'ChIJNdhgcQDJlzMRXBmR3R1remc'),
  ('key-coffee', 'Key Coffee', 'Makati', 14.5519670, 121.0251987, null, 'ChIJ_fF6D1fJlzMRXBEuOjajVyQ'),
  ('key-coffee', 'Key Coffee', 'Eastwood, Quezon City', 14.5929114, 121.0810182, null, 'ChIJs2hCdgDHlzMRo5vEZfOunx4'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'BGC, Taguig', 14.5585541, 121.0525579, null, 'ChIJyZrVLrDJlzMRVMwrrBwaa-g'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Malate, Manila', 14.5764850, 120.9840002, null, 'ChIJN8icZgDLlzMRBBS5LWjrcqU'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Binondo, Manila', 14.6030992, 120.9734707, null, 'ChIJUbZ4BgDLlzMRhK3ycvc3eJk'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Makati', 14.5505050, 121.0279049, null, 'ChIJvz6CPwDJlzMRdHW7MmnZtpQ'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Eastwood, Quezon City', 14.6090325, 121.0809112, null, 'ChIJjd3oBwC5lzMR91E0RhqWOaM'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Mall of Asia, Pasay', 14.5269257, 120.9875398, null, 'ChIJs1RHGQDNlzMRsCBZumOfvDw'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Cubao, Quezon City', 14.6208416, 121.0527344, 'N12284675195', 'ChIJiZUvRgC3lzMRxBSHD4JekKE'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Mall of Asia, Pasay', 14.5351833, 120.9825164, 'N12183459631', 'ChIJw9N8EQDLlzMR5hxJOz5D-Y4'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Eastwood, Quezon City', 14.5929114, 121.0810182, null, 'ChIJ5fVDEQDHlzMRExYyRvOu9XY'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'North EDSA, Quezon City', 14.6519646, 121.0358188, null, 'ChIJlyr-DAC3lzMRuGSUSj-pgbM'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Ortigas, Pasig', 14.5911189, 121.0596699, null, 'ChIJEyqSDwDJlzMRtRISo1sG84s'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Fairview, Quezon City', 14.7334740, 121.0583088, null, 'ChIJgSPXJQCxlzMRx5VDy3Lg27s'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'Katipunan, Quezon City', 14.6505242, 121.0754084, null, 'ChIJWTw3WgC3lzMRArLjXiJwuBg'),
  ('the-matcha-tokyo', 'The Matcha Tokyo', 'San Juan', 14.6149403, 121.0380574, null, 'ChIJZ_BoMgC3lzMRrjQLKi_6OoE'),
  ('afters-espresso', 'Afters Espresso', 'Tomas Morato, Quezon City', 14.6289212, 121.0342280, 'N3281364461', 'ChIJl6GyWbO3lzMRGsL8uqKSiZA'),
  ('common-folk', 'Common Folk', 'Katipunan, Quezon City', 14.6651689, 121.0829271, 'N13792436761', 'ChIJfbeUuji5lzMROHRo93gRIV4'),
  ('the-fat-seed', 'The Fat Seed', 'BGC, Taguig', 14.5489376, 121.0502061, 'N8326628617', 'ChIJ0flw12_JlzMRih6LRajZ2LU'),
  ('the-fat-seed', 'The Fat Seed', 'Alabang, Muntinlupa', 14.4235768, 121.0260104, 'N14247443689', 'ChIJRXCsGTTRlzMRxYg4YBcCWL4'),
  ('the-fat-seed', 'The Fat Seed', 'Makati', 14.5505050, 121.0279049, null, 'ChIJiamlUwDJlzMRMqz2j_YpczM'),
  ('the-fat-seed', 'The Fat Seed', 'Makati', 14.5527139, 121.0214688, null, 'ChIJ_dTcFQ3JlzMRmD6Wggq5h2E'),
  ('papakape', 'Papakape', 'Intramuros, Manila', 14.5868957, 120.9812443, null, 'ChIJG23-eADLlzMRghvQyB-N8zw'),
  ('bungalow-cafe', 'Bungalow Cafe', 'Alabang, Muntinlupa', 14.4232930, 121.0263776, 'N2751076218', 'ChIJcZnxyiDRlzMRBaPSwAut-Vo'),
  ('angkan-coffee', 'Angkan Coffee', 'Cubao, Quezon City', 14.6217409, 121.0531237, null, 'ChIJpQgJSQC3lzMRbrvFeu4pPSc'),
  ('angkan-coffee', 'Angkan Coffee', 'Ortigas, Pasig', 14.5851040, 121.0591464, null, 'ChIJ-1qP2gjJlzMREHh3FJlRjWA'),
  ('angkan-coffee', 'Angkan Coffee', 'Kapitolyo, Pasig', 14.5751410, 121.0634716, null, 'ChIJU66g80bJlzMRnxdVhBGqsAs'),
  ('angkan-coffee', 'Angkan Coffee', 'Makati', 14.5535834, 121.0232447, null, 'ChIJk2rjPgDJlzMR1d0k0l7VpvA'),
  ('cong-ca-phe', 'Cộng Cà Phê', 'Mall of Asia, Pasay', 14.5351613, 120.9819796, null, 'ChIJ_-CeWADLlzMRfTOwooJKHn8'),
  ('cong-ca-phe', 'Cộng Cà Phê', 'Binondo, Manila', 14.6030992, 120.9734707, null, 'ChIJVawzegDLlzMRLPpbd1b5oVs'),
  ('arabica', '% Arabica', 'Ortigas, Pasig', 14.5851040, 121.0591464, null, 'ChIJA4v2BLXJlzMR1EfXL8zoNbI'),
  ('arabica', '% Arabica', 'BGC, Taguig', 14.5519351, 121.0476719, 'N11955988333', 'ChIJxaHQV0rJlzMRqtw8y6MrNlE'),
  ('arabica', '% Arabica', 'BGC, Taguig', 14.5585541, 121.0525579, null, 'ChIJT5Tlc43JlzMRjcxppGxrWqc'),
  ('niseko-coffee', 'Niseko Coffee', 'Greenhills, San Juan', 14.6022465, 121.0486168, null, 'ChIJP6DdELy3lzMRddlwOuQxSVg'),
  ('sama-cafe-and-diner', 'Sama Cafe + Diner', 'BGC, Taguig', 14.5562638, 121.0525794, 'N11863889969', 'ChIJGWRtUwDJlzMRMEXjeI7iO9o'),
  ('panco-cafe', 'Panco Cafe', 'Legazpi Village, Makati', 14.5551419, 121.0191010, 'N10675520405', 'ChIJTYMn4f_JlzMR5ziOki1ovV8'),
  ('super-matcha', 'Super Matcha', 'BGC, Taguig', 14.5455925, 121.0538079, null, 'ChIJG6eXBwDJlzMRI-y1crfV3rE'),
  ('super-matcha', 'Super Matcha', 'Ortigas, Pasig', 14.5845525, 121.0564554, null, 'ChIJ-TNyIgDJlzMREwl-WZl_GVk'),
  ('super-matcha', 'Super Matcha', 'BGC, Taguig', 14.5512262, 121.0487009, null, 'ChIJE-FLQQDJlzMR6IE3ixjNSAI'),
  ('super-matcha', 'Super Matcha', 'Makati', 14.5519670, 121.0251987, null, 'ChIJiR9QUADJlzMRgTsUKuR8ZuY');

-- Existing OSM rows: add the brand, and the Google ID unless another row already holds it.
update public.places p set
  brand = s.brand,
  google_place_id = coalesce(p.google_place_id, (select s.google_place_id where not exists (
    select 1 from public.places x where x.google_place_id = s.google_place_id and x.id <> p.id)))
from seed_spots s
where p.osm_id = s.osm_id;

-- Existing Google-only rows: fill in the spot, unless an OSM row (above) already pins it; then just add the brand.
update public.places p set
  brand = s.brand,
  name = coalesce(p.name, s.name),
  area = case when x.id is null then coalesce(p.area, s.area) else p.area end,
  lat = case when x.id is null then coalesce(p.lat, s.lat) else p.lat end,
  lng = case when x.id is null then coalesce(p.lng, s.lng) else p.lng end,
  osm_id = case when x.id is null then coalesce(p.osm_id, s.osm_id) else p.osm_id end
from seed_spots s
left join public.places x on x.osm_id = s.osm_id
where p.google_place_id = s.google_place_id and p.osm_id is distinct from s.osm_id;

insert into public.places (kind, brand, name, area, lat, lng, osm_id, google_place_id, created_by)
select 'venue', s.brand, s.name, s.area, s.lat, s.lng, s.osm_id, s.google_place_id, null
from seed_spots s
where not exists (select 1 from public.places p where p.osm_id = s.osm_id or p.google_place_id = s.google_place_id);

-- A branch people added before this list.
update public.places set brand = 'harlan-and-holden-coffee' where osm_id = 'N2440067731';
