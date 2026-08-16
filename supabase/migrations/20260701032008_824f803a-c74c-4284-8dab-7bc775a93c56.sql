
-- 1) Remove duplicate player rows that have a broken image_url = '69' (safe: 0 portfolios ref them)
DELETE FROM public.players p
WHERE p.image_url = '69'
  AND EXISTS (
    SELECT 1 FROM public.players q
    WHERE q.name = p.name AND q.id <> p.id
      AND q.image_url IS NOT NULL AND q.image_url <> '69' AND q.image_url <> ''
  );

-- 2) Any remaining broken image_urls → NULL (frontend renders silhouette fallback)
UPDATE public.players SET image_url = NULL WHERE image_url = '69' OR image_url = '';

-- 3) Add debut_year for realistic career-length Max graphs
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS debut_year INTEGER;

-- Seed debut years for known NBA players (curated). Unknown → 2024 (recent rookies).
UPDATE public.players SET debut_year = CASE name
  WHEN 'LeBron James' THEN 2003
  WHEN 'Chris Paul' THEN 2005
  WHEN 'Kevin Durant' THEN 2007
  WHEN 'Mike Conley' THEN 2007
  WHEN 'James Harden' THEN 2009
  WHEN 'Stephen Curry' THEN 2009
  WHEN 'DeMar DeRozan' THEN 2009
  WHEN 'Klay Thompson' THEN 2011
  WHEN 'Kawhi Leonard' THEN 2011
  WHEN 'Jimmy Butler' THEN 2011
  WHEN 'Kyrie Irving' THEN 2011
  WHEN 'Nikola Vucevic' THEN 2011
  WHEN 'Damian Lillard' THEN 2012
  WHEN 'Anthony Davis' THEN 2012
  WHEN 'Draymond Green' THEN 2012
  WHEN 'Bradley Beal' THEN 2012
  WHEN 'Khris Middleton' THEN 2012
  WHEN 'Giannis Antetokounmpo' THEN 2013
  WHEN 'Rudy Gobert' THEN 2013
  WHEN 'CJ McCollum' THEN 2013
  WHEN 'Andrew Wiggins' THEN 2014
  WHEN 'Julius Randle' THEN 2014
  WHEN 'Nikola Jokic' THEN 2015
  WHEN 'Devin Booker' THEN 2015
  WHEN 'Karl-Anthony Towns' THEN 2015
  WHEN 'Kristaps Porzingis' THEN 2015
  WHEN 'D''Angelo Russell' THEN 2015
  WHEN 'Myles Turner' THEN 2015
  WHEN 'Bobby Portis' THEN 2015
  WHEN 'Norman Powell' THEN 2015
  WHEN 'Terry Rozier' THEN 2015
  WHEN 'Josh Richardson' THEN 2015
  WHEN 'Jusuf Nurkic' THEN 2014
  WHEN 'Ben Simmons' THEN 2017
  WHEN 'Joel Embiid' THEN 2016
  WHEN 'Jamal Murray' THEN 2016
  WHEN 'Pascal Siakam' THEN 2016
  WHEN 'Domantas Sabonis' THEN 2016
  WHEN 'Buddy Hield' THEN 2016
  WHEN 'Malcolm Brogdon' THEN 2016
  WHEN 'Caris LeVert' THEN 2016
  WHEN 'Ivica Zubac' THEN 2016
  WHEN 'Dejounte Murray' THEN 2016
  WHEN 'Jaylen Brown' THEN 2016
  WHEN 'Brandon Ingram' THEN 2016
  WHEN 'Bam Adebayo' THEN 2017
  WHEN 'Jayson Tatum' THEN 2017
  WHEN 'De''Aaron Fox' THEN 2017
  WHEN 'Donovan Mitchell' THEN 2017
  WHEN 'Lauri Markkanen' THEN 2017
  WHEN 'Kyle Kuzma' THEN 2017
  WHEN 'OG Anunoby' THEN 2017
  WHEN 'Jarrett Allen' THEN 2017
  WHEN 'Derrick White' THEN 2017
  WHEN 'Josh Hart' THEN 2017
  WHEN 'Dillon Brooks' THEN 2017
  WHEN 'Luka Doncic' THEN 2018
  WHEN 'Trae Young' THEN 2018
  WHEN 'Shai Gilgeous-Alexander' THEN 2018
  WHEN 'Jaren Jackson Jr.' THEN 2018
  WHEN 'Michael Porter Jr.' THEN 2018
  WHEN 'Mikal Bridges' THEN 2018
  WHEN 'Deandre Ayton' THEN 2018
  WHEN 'Kevin Huerter' THEN 2018
  WHEN 'Robert Williams III' THEN 2018
  WHEN 'Jalen Brunson' THEN 2018
  WHEN 'Landry Shamet' THEN 2018
  WHEN 'Zion Williamson' THEN 2019
  WHEN 'Ja Morant' THEN 2019
  WHEN 'RJ Barrett' THEN 2019
  WHEN 'Coby White' THEN 2019
  WHEN 'Tyler Herro' THEN 2019
  WHEN 'Cam Johnson' THEN 2019
  WHEN 'PJ Washington' THEN 2019
  WHEN 'P.J. Washington' THEN 2019
  WHEN 'Brandon Clarke' THEN 2019
  WHEN 'Grant Williams' THEN 2019
  WHEN 'Nickeil Alexander-Walker' THEN 2019
  WHEN 'Nic Claxton' THEN 2019
  WHEN 'LaMelo Ball' THEN 2020
  WHEN 'Anthony Edwards' THEN 2020
  WHEN 'Tyrese Haliburton' THEN 2020
  WHEN 'Immanuel Quickley' THEN 2020
  WHEN 'Desmond Bane' THEN 2020
  WHEN 'Payton Pritchard' THEN 2020
  WHEN 'Jaden McDaniels' THEN 2020
  WHEN 'Isaiah Stewart' THEN 2020
  WHEN 'Devin Vassell' THEN 2020
  WHEN 'Cole Anthony' THEN 2020
  WHEN 'Precious Achiuwa' THEN 2020
  WHEN 'Aleksej Pokusevski' THEN 2020
  WHEN 'Cade Cunningham' THEN 2021
  WHEN 'Jalen Green' THEN 2021
  WHEN 'Evan Mobley' THEN 2021
  WHEN 'Scottie Barnes' THEN 2021
  WHEN 'Jalen Suggs' THEN 2021
  WHEN 'Franz Wagner' THEN 2021
  WHEN 'Alperen Sengun' THEN 2021
  WHEN 'Chris Duarte' THEN 2021
  WHEN 'Josh Giddey' THEN 2021
  WHEN 'Jonathan Kuminga' THEN 2021
  WHEN 'Trey Murphy III' THEN 2021
  WHEN 'Herbert Jones' THEN 2021
  WHEN 'Austin Reaves' THEN 2021
  WHEN 'Ayo Dosunmu' THEN 2021
  WHEN 'Ziaire Williams' THEN 2021
  WHEN 'Cam Thomas' THEN 2021
  WHEN 'Bones Hyland' THEN 2021
  WHEN 'Paolo Banchero' THEN 2022
  WHEN 'Chet Holmgren' THEN 2022
  WHEN 'Jabari Smith Jr.' THEN 2022
  WHEN 'Jaden Ivey' THEN 2022
  WHEN 'Bennedict Mathurin' THEN 2022
  WHEN 'Keegan Murray' THEN 2022
  WHEN 'Shaedon Sharpe' THEN 2022
  WHEN 'Dyson Daniels' THEN 2022
  WHEN 'Jeremy Sochan' THEN 2022
  WHEN 'Tari Eason' THEN 2022
  WHEN 'Walker Kessler' THEN 2022
  WHEN 'Christian Braun' THEN 2022
  WHEN 'Jalen Williams' THEN 2022
  WHEN 'Mark Williams' THEN 2022
  WHEN 'Jaylin Williams' THEN 2022
  WHEN 'Andrew Nembhard' THEN 2022
  WHEN 'AJ Griffin' THEN 2022
  WHEN 'Victor Wembanyama' THEN 2023
  WHEN 'Brandon Miller' THEN 2023
  WHEN 'Scoot Henderson' THEN 2023
  WHEN 'Amen Thompson' THEN 2023
  WHEN 'Ausar Thompson' THEN 2023
  WHEN 'Anthony Black' THEN 2023
  WHEN 'Bilal Coulibaly' THEN 2023
  WHEN 'Jarace Walker' THEN 2023
  WHEN 'Cason Wallace' THEN 2023
  WHEN 'Dereck Lively II' THEN 2023
  WHEN 'Gradey Dick' THEN 2023
  WHEN 'Jaime Jaquez Jr.' THEN 2023
  WHEN 'Keyonte George' THEN 2023
  WHEN 'Trayce Jackson-Davis' THEN 2023
  WHEN 'GG Jackson' THEN 2023
  WHEN 'Brandin Podziemski' THEN 2023
  WHEN 'Zach Edey' THEN 2024
  WHEN 'Alex Sarr' THEN 2024
  WHEN 'Zaccharie Risacher' THEN 2024
  WHEN 'Reed Sheppard' THEN 2024
  WHEN 'Stephon Castle' THEN 2024
  WHEN 'Rob Dillingham' THEN 2024
  WHEN 'Donovan Clingan' THEN 2024
  WHEN 'Cody Williams' THEN 2024
  WHEN 'Ron Holland' THEN 2024
  WHEN 'Matas Buzelis' THEN 2024
  WHEN 'Devin Carter' THEN 2024
  WHEN 'Ja''Kobe Walter' THEN 2024
  WHEN 'Yves Missi' THEN 2024
  WHEN 'Kel''el Ware' THEN 2024
  WHEN 'Isaiah Collier' THEN 2024
  WHEN 'Bub Carrington' THEN 2024
  WHEN 'Kyshawn George' THEN 2024
  WHEN 'Tristan da Silva' THEN 2024
  WHEN 'Zach Collins' THEN 2017
  WHEN 'Zach LaVine' THEN 2014
  WHEN 'Nikola Vučević' THEN 2011
  WHEN 'Fred VanVleet' THEN 2016
  WHEN 'Aaron Gordon' THEN 2014
  WHEN 'Jrue Holiday' THEN 2009
  WHEN 'Paul George' THEN 2010
  WHEN 'Tyrese Maxey' THEN 2020
  WHEN 'Jordan Poole' THEN 2019
  WHEN 'Isaiah Hartenstein' THEN 2017
  WHEN 'Rui Hachimura' THEN 2019
  WHEN 'Jalen Johnson' THEN 2021
  WHEN 'Naz Reid' THEN 2019
  WHEN 'Bogdan Bogdanovic' THEN 2017
  WHEN 'Larry Nance Jr.' THEN 2015
  WHEN 'Russell Westbrook' THEN 2008
  WHEN 'Kevon Looney' THEN 2015
  WHEN 'Lu Dort' THEN 2019
  WHEN 'Miles Bridges' THEN 2018
  WHEN 'Jerami Grant' THEN 2014
  WHEN 'Deni Avdija' THEN 2020
  WHEN 'Trey Murphy' THEN 2021
  WHEN 'Nickeil Alexander-Walker' THEN 2019
  WHEN 'Peyton Watson' THEN 2022
  WHEN 'Anfernee Simons' THEN 2018
  WHEN 'Darius Garland' THEN 2019
  WHEN 'Collin Sexton' THEN 2018
  ELSE NULL
END
WHERE debut_year IS NULL;

-- Anyone still NULL is treated as 2024 rookie
UPDATE public.players SET debut_year = 2024 WHERE debut_year IS NULL;

-- 4) Terms of the Day table (365 slots, rotated by (dayOfYear-1) % count)
CREATE TABLE IF NOT EXISTS public.terms_of_day (
  id BIGSERIAL PRIMARY KEY,
  position INTEGER NOT NULL UNIQUE,
  term TEXT NOT NULL,
  definition TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.terms_of_day TO anon, authenticated;
GRANT ALL ON public.terms_of_day TO service_role;

ALTER TABLE public.terms_of_day ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Terms are publicly readable"
  ON public.terms_of_day FOR SELECT
  USING (true);
