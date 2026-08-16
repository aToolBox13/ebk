// Dynamic custom titles unlocked by realized-PnL milestones.

export type TitleDef = { name: string; threshold: number; flavor: string };

// Unlocked when peak_realized_pnl >= threshold (in $)
export const GOOD_TITLES: TitleDef[] = [
  { name: "Uncle Drew", threshold: 0, flavor: "You showed up. Everybody starts here." },
  { name: "The Akron Hammer", threshold: 500, flavor: "First real bag. Nailed a call." },
  { name: "Slim Reaper", threshold: 1500, flavor: "Cold-blooded closer. Locks in gains." },
  { name: "Area 51", threshold: 3000, flavor: "Alien-level plays that shouldn't be legal." },
  { name: "Brunson Burner", threshold: 5000, flavor: "Torching the tape night after night." },
  { name: "The Maine Event", threshold: 7500, flavor: "Main-card energy. People tune in for your trades." },
  { name: "The Klaw", threshold: 10000, flavor: "Silent, surgical, terrifying." },
  { name: "Time Lord", threshold: 15000, flavor: "You bend the market clock. Entries feel scripted." },
  { name: "Web-Embiid", threshold: 25000, flavor: "Wall Street's friendly neighborhood MVP." },
  { name: "The Anomaly", threshold: 50000, flavor: "Statistically impossible. You're rewriting the model." },
];

// Unlocked when worst_realized_pnl <= threshold (i.e. losses this deep)
export const BAD_TITLES: TitleDef[] = [
  { name: "Dubious Handle", threshold: -500, flavor: "Handle got a little loose. It happens." },
  { name: "PB-No-J", threshold: -1500, flavor: "Missing the sandwich. Missing the shot." },
  { name: "Ja Warrant", threshold: -3000, flavor: "Every position feels like a red flag." },
  { name: "Day-To-Davis", threshold: -5000, flavor: "Doubtful, questionable, out. Never on the floor for the win." },
  { name: "Kumbucket", threshold: -10000, flavor: "The portfolio has holes. Big ones." },
];

export function getUnlockedTitles(peak: number, worst: number): TitleDef[] {
  const good = GOOD_TITLES.filter((t) => peak >= t.threshold);
  const bad = BAD_TITLES.filter((t) => worst <= t.threshold);
  return [...good, ...bad];
}
