// Map roster names → NBA.com player IDs (stable, official headshots).
import silhouette from "@/assets/player-silhouette.png";

const NBA_IDS: Record<string, string> = {
  // Lakers
  "LeBron James": "2544", "Anthony Davis": "203076", "Austin Reaves": "1630559",
  "D'Angelo Russell": "1626156", "Rui Hachimura": "1629060",
  // Warriors
  "Stephen Curry": "201939", "Draymond Green": "203110", "Klay Thompson": "202691",
  "Andrew Wiggins": "203952", "Jonathan Kuminga": "1630228",
  // Celtics
  "Jayson Tatum": "1628369", "Jaylen Brown": "1627759", "Kristaps Porzingis": "204001",
  "Jrue Holiday": "201950", "Derrick White": "1628401",
  // Nuggets
  "Nikola Jokic": "203999", "Jamal Murray": "1627750", "Aaron Gordon": "203932",
  "Michael Porter Jr.": "1629008", "Christian Braun": "1631128",
  // Mavericks
  "Luka Doncic": "1629029", "Kyrie Irving": "202681", "P.J. Washington": "1629023",
  "Dereck Lively II": "1641726",
  // Wolves
  "Anthony Edwards": "1630162", "Rudy Gobert": "203497", "Mike Conley": "201144",
  "Julius Randle": "203944",
  // Knicks
  "Karl-Anthony Towns": "1626157", "Jalen Brunson": "1628973", "OG Anunoby": "1628384",
  "Mikal Bridges": "1628969", "Josh Hart": "1628404",
  // Bucks
  "Giannis Antetokounmpo": "203507", "Damian Lillard": "203081",
  "Khris Middleton": "203114", "Bobby Portis": "1626171",
  // Suns
  "Kevin Durant": "201142", "Devin Booker": "1626164", "Bradley Beal": "203078",
  "Jusuf Nurkic": "203994",
  // Heat
  "Jimmy Butler": "202710", "Bam Adebayo": "1628389", "Tyler Herro": "1629639",
  "Terry Rozier": "1626179",
  // 76ers
  "Joel Embiid": "203954", "Tyrese Maxey": "1630178", "Paul George": "202331",
  // Thunder
  "Shai Gilgeous-Alexander": "1628983", "Chet Holmgren": "1631096",
  "Jalen Williams": "1631114", "Isaiah Hartenstein": "1628392",
  // Grizzlies
  "Ja Morant": "1629630", "Desmond Bane": "1630217", "Jaren Jackson Jr.": "1628991",
  // Pelicans
  "Zion Williamson": "1629627", "Brandon Ingram": "1627742", "CJ McCollum": "203468",
  "Dejounte Murray": "1627749",
  // Kings
  "De'Aaron Fox": "1628368", "Domantas Sabonis": "1627734", "DeMar DeRozan": "201942",
  // Cavaliers
  "Donovan Mitchell": "1628378", "Darius Garland": "1629636", "Evan Mobley": "1630596",
  "Jarrett Allen": "1628386",
  // Magic
  "Paolo Banchero": "1631094", "Franz Wagner": "1630532", "Jalen Suggs": "1630591",
  // Pacers
  "Tyrese Haliburton": "1630169", "Pascal Siakam": "1627783", "Myles Turner": "1626167",
  // Hawks
  "Trae Young": "1629027", "Jalen Johnson": "1630552",
  // Bulls
  "Zach LaVine": "203897", "Nikola Vucevic": "202696", "Coby White": "1629632",
  // Raptors
  "Scottie Barnes": "1630567", "RJ Barrett": "1629628", "Immanuel Quickley": "1630193",
  // Hornets
  "LaMelo Ball": "1630163", "Brandon Miller": "1641706",
  // Wizards
  "Jordan Poole": "1629673", "Kyle Kuzma": "1628398",
  // Pistons
  "Cade Cunningham": "1630595", "Jaden Ivey": "1631093", "Jalen Duren": "1631105",
  // Nets
  "Cam Thomas": "1630560", "Nic Claxton": "1629651",
  // Blazers
  "Anfernee Simons": "1629014", "Deandre Ayton": "1629028", "Shaedon Sharpe": "1631101",
  // Jazz
  "Lauri Markkanen": "1628374", "Collin Sexton": "1629012", "Walker Kessler": "1631117",
  // Spurs
  "Victor Wembanyama": "1641705", "Devin Vassell": "1630170", "Chris Paul": "101108",
  "Scoot Henderson": "1631110",
  // Rockets
  "Alperen Sengun": "1630578", "Jalen Green": "1630224", "Fred VanVleet": "1627832",
  "Amen Thompson": "1641708",
  // Clippers
  "Kawhi Leonard": "202695", "James Harden": "201935", "Norman Powell": "1626181",
  "Ivica Zubac": "1627826",
};

export const DEFAULT_SILHOUETTE = silhouette;

export function getPlayerImage(name: string, imageUrl?: string | null) {
  if (imageUrl && imageUrl !== "69" && imageUrl.trim() !== "") return imageUrl;
  const id = NBA_IDS[name];
  return id ? `https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png` : silhouette;
}

/** onError handler for <img> — swaps in the silhouette fallback exactly once. */
export function handleImageError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.src === silhouette || img.dataset.fallback === "1") return;
  img.dataset.fallback = "1";
  img.src = silhouette;
}

export function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}
