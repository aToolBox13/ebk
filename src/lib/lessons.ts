// Interactive, in-depth lesson content. Each lesson has 6-8 prose steps
// (2-4 paragraphs each), a worked example, a hero image, and a 5-question
// end-of-lesson quiz. A user must answer ≥ 4/5 to claim the $10 reward.

import metricsImg from "@/assets/lessons/metrics.jpg";
import stopLossImg from "@/assets/lessons/stop-loss.jpg";
import stopLimitImg from "@/assets/lessons/stop-limit.jpg";
import takeProfitImg from "@/assets/lessons/take-profit.jpg";
import limitBuyImg from "@/assets/lessons/limit-buy.jpg";
import shortSellImg from "@/assets/lessons/short-sell.jpg";

export type LessonStep = {
  heading: string;
  body: string;
  example?: string;
};

export type QuizQuestion = {
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
};

export type Lesson = {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  minutes: number;
  hero: string;
  steps: LessonStep[];
  quiz: QuizQuestion[];
};

export const LESSON_REWARD = 10;
export const QUIZ_PASS_THRESHOLD = 4; // out of 5

export const LESSONS: Lesson[] = [
  {
    id: "metrics",
    title: "Reading Key Metrics",
    subtitle: "Market Cap, P/E, Beta, 52-Week Range, Dividend Yield",
    emoji: "📊",
    minutes: 7,
    hero: metricsImg,
    steps: [
      {
        heading: "Why metrics matter more than headlines",
        body: "When you open a player's page in EBK, you see a number for the current price, and that number is the loudest thing on the screen. The trap is that the price alone tells you almost nothing about whether the player is a good buy. A $400 share of Nikola Jokic and a $40 share of a rookie are not comparable just because one number is bigger. Metrics are the translation layer between a raw ticker price and the underlying reality of what you are actually buying.\n\nEvery serious trader on Wall Street looks at the same handful of numbers before committing capital, and this lesson walks through the ones that matter most inside EBK. Skim past this section and you will keep buying stocks the way beginners do: on vibes. Read it carefully and you start speaking the actual language of finance.",
      },
      {
        heading: "Market cap: the true size of a bet",
        body: "Market capitalization is share price multiplied by the total number of shares outstanding. It answers the question: if you wanted to buy every single share of this player right now, how much would that cost? A player at $250 with one million shares in circulation has a market cap of $250 million, and that is the number Wall Street uses to bucket companies into large-cap, mid-cap, and small-cap tiers.\n\nMarket cap is a much better sizing signal than share price because it accounts for supply. A $10 stock with a billion shares is a bigger company than a $500 stock with fifty thousand shares. Larger caps tend to be more stable because more capital is required to move them, while smaller caps can double or halve on a single piece of news.",
        example: "Worked example: Jokic trades at $445 with 500,000 shares outstanding, giving a market cap of $222.5 million. A rookie trades at $22 with 2 million shares outstanding, market cap of $44 million. Even though the rookie's price is a fraction of Jokic's, Jokic is roughly five times the size of a company. If a news story flushes 10% of the value out of each, Jokic loses $22 million of market cap while the rookie loses only $4.4 million.",
      },
      {
        heading: "Price-to-Earnings: what you pay for each dollar of output",
        body: "The Price-to-Earnings ratio, or P/E, asks a simple question: for every dollar of production this player generates per season, how many dollars are you paying up-front to own a share? If a player produces one dollar of statistical earnings per year and the share price is fifteen dollars, the P/E is fifteen. You are paying fifteen years of production, at today's rate, to own the stock right now.\n\nA high P/E means the market expects future production to grow much faster than today's number. Investors are paying a premium because they believe next season, and the season after that, will be even better. A low P/E means the market is either skeptical (perhaps age, injury history, or role concerns) or the player is genuinely undervalued and you have found a bargain. Neither is automatically good or bad. High P/E tech stocks in the real market have made fortunes; they have also crashed spectacularly when growth failed to materialize.",
        example: "Worked example: Victor Wembanyama has a P/E of 42 and Nikola Jokic has a P/E of 18. Wemby's number is high because the market is paying today for his projected future MVP seasons. Jokic's number is low because he is already producing at his peak: you are paying for what he does now, not for growth. Both can be great buys — one is a growth bet, the other a value bet.",
      },
      {
        heading: "Beta: how wild the ride will be",
        body: "Beta measures how much a stock moves relative to the overall market. A beta of 1.0 means the player tracks the market almost exactly: when the whole league is up 2%, this player is up roughly 2%. A beta of 1.5 means the player moves 50% more than the market in both directions, which is great in a rally and painful in a selloff. A beta below 1.0 signals a defensive, steady name that softens the shock of bad market days.\n\nWhy does beta matter? Because two players with identical returns over a year can have wildly different experiences during that year. A high-beta player might be up 20% but whip through swings of plus and minus 8% every week. A low-beta player might also be up 20% but with almost no drama along the way. Your ability to hold through the volatility is a real, personal constraint, and beta is the number that describes how much stomach the position will require.",
        example: "Worked example: Ja Morant has a beta of 2.1 because his price whipsaws on injury updates, viral highlights, and league discipline news. Chris Paul has a beta of 0.4 because he is a veteran with steady production. On a market up-day of +3%, Morant would tend to rip +6.3%. On a bad day of -3%, he would drop -6.3%. Paul, on the same days, moves roughly ±1.2%.",
      },
      {
        heading: "52-week high and low: the market's memory",
        body: "The 52-week high and low are the extreme prices a stock has touched in the past year. These two numbers become psychological anchors for the entire market. When a price finally breaks above its 52-week high, momentum traders pile in aggressively because that price now represents 'a new all-time high, everyone wants in.' The move above the high often triggers a cascade of buying that fuels itself.\n\nGrinding along the 52-week low is the mirror image. Bargain hunters start sniffing around because the price is 'as cheap as it has ever been.' But there is a warning that goes with this: cheap can always get cheaper. A player at his 52-week low is often there for a reason — an injury, a bad matchup stretch, trade rumors — and the low can break to a new low just as easily as it can bounce.",
      },
      {
        heading: "Dividend yield: getting paid to hold",
        body: "In the real market, some companies pay their shareholders a slice of profits every quarter, called a dividend. Dividend yield is the annual dividend divided by the current share price, expressed as a percentage. A 4% yield means you collect 4 cents of cash for every dollar you have invested, every year, just for holding the stock. It behaves like rent income on a property you own.\n\nThe trap to watch for is the 'yield trap.' Yield goes up either because the dividend was raised (good) or because the stock price collapsed (bad). A stock at $100 paying a $4 dividend has a 4% yield. If the price crashes to $40 but the dividend stays the same, the yield suddenly reads 10% — but you have lost 60% of your capital. Read the reason behind a rising yield before you buy it.",
        example: "Worked example: In EBK, a veteran playing on a max contract might carry a synthetic yield modeled after his consistent floor performance. If his share is $200 and his implied annual payout is $6, the yield is 3%. If a scandal cuts his price in half to $100 while the payout is unchanged, the yield jumps to 6% — but only because half your capital just evaporated.",
      },
      {
        heading: "Reading them together, not in isolation",
        body: "Any single metric can lie. A low P/E can mean 'undervalued gem' or 'the market knows something you don't.' A high beta can mean 'growth rocket' or 'about to blow up.' The reason professional analysts look at four or five metrics at once is because they cross-check each other. A high P/E with a low beta is a rare, quality growth name. A low P/E with a high beta is often a value-trap: cheap for a reason, and volatile while you wait to be proven right.\n\nBuild the habit inside EBK: before every trade, glance at market cap for size, P/E for expectations, beta for volatility, and 52-week range for context. Thirty seconds of pattern-matching across these numbers will save you from more bad trades than any hot tip ever will.",
      },
    ],
    quiz: [
      {
        prompt: "A player has a P/E of 40 and a beta of 1.8. Which reading is most likely correct?",
        choices: [
          "A safe blue-chip veteran nearing retirement",
          "The market expects strong growth, and shares will swing hard",
          "An undervalued bargain buy",
          "A defensive, low-volatility hold",
        ],
        correctIndex: 1,
        explanation:
          "A high P/E signals growth expectations priced in. A beta of 1.8 signals 80% larger moves than the market. Growth plus volatility is the classic high-conviction, high-risk profile.",
      },
      {
        prompt: "Player A: price $50, one million shares. Player B: price $200, one hundred thousand shares. Which is the bigger 'company' by market cap?",
        choices: [
          "Player A, because it has a lower price and higher volume",
          "Player B, because $200 is greater than $50",
          "Player A, because $50 × 1,000,000 = $50M is greater than $200 × 100,000 = $20M",
          "They are equal because market cap is just the average of the two",
        ],
        correctIndex: 2,
        explanation:
          "Market cap equals price times shares outstanding. Player A's $50M cap is 2.5× larger than Player B's $20M cap, even though B has the higher share price.",
      },
      {
        prompt: "The market drops 4% in a day. A player has a beta of 0.5. Roughly what happens to his price?",
        choices: [
          "Drops 8%, because beta amplifies losses",
          "Drops 4%, because he moves with the market",
          "Drops around 2%, because his beta cushions the move",
          "Rises 4%, because low beta means inverse to the market",
        ],
        correctIndex: 2,
        explanation:
          "Beta of 0.5 means the player moves at half the market's magnitude. A −4% market day translates to roughly −2% for a beta-0.5 name.",
      },
      {
        prompt: "A player breaks above his 52-week high on strong volume. What effect does this typically have?",
        choices: [
          "Institutional sellers flood in and crush the price",
          "Momentum buyers pile in and fuel further upside",
          "The stock is immediately halted from trading",
          "Nothing — the 52-week high is a random data point",
        ],
        correctIndex: 1,
        explanation:
          "Breaking a 52-week high is a well-known momentum trigger. Trend-followers treat it as confirmation and add to positions, which often fuels the move higher.",
      },
      {
        prompt: "A stock's dividend yield jumps from 3% to 8% in one week without the company raising the dividend. What is the most likely explanation?",
        choices: [
          "The company got much more profitable",
          "The share price crashed, mechanically raising the yield",
          "The exchange doubled the dividend calculation",
          "Beta increased which increased the yield",
        ],
        correctIndex: 1,
        explanation:
          "This is the classic 'yield trap.' A yield rising sharply without a dividend hike almost always means the denominator (price) crashed. Investors buying only for the yield end up catching a falling knife.",
      },
    ],
  },
  {
    id: "stop-loss",
    title: "Stop-Loss Orders",
    subtitle: "Your automatic ejector seat when a trade goes wrong",
    emoji: "🛡️",
    minutes: 6,
    hero: stopLossImg,
    steps: [
      {
        heading: "What a stop-loss actually is",
        body: "A stop-loss is a resting sell order that you place below the current market price, with a broker's promise: 'if the price ever falls to this level, sell my shares immediately at whatever price the market offers next.' You are not selling now. You are pre-authorizing a sale that only fires if the trade turns against you. Until then it sits invisibly in the order book.\n\nThink of it as an ejector seat. When you are flying a fighter jet and something catastrophic happens, you do not have time to weigh options and negotiate with the ground. You pull the handle and get out. A stop-loss is the pre-installed handle for your position. Trade turns ugly, the handle pulls itself, and you are on the sidelines before the damage compounds.",
      },
      {
        heading: "Why professionals use stops on every position",
        body: "The single most expensive mistake a beginner makes is 'I'll just watch it and sell if it gets bad.' In practice, this almost never works. When a stock is falling, the human brain does not think clearly. You bargain with the loss, tell yourself it will bounce, add to the position to 'average down,' and freeze. By the time you finally sell, the loss is two or three times what a stop-loss would have capped it at.\n\nStops solve this by removing emotion. You decide the maximum you are willing to lose while you are calm and rational — the moment you place the trade. From then on, the market executes your rule without asking you again. Every professional trader operates this way. Discipline is not about being strong in the moment; it is about pre-committing to the rule when the moment has not arrived yet.",
      },
      {
        heading: "How to pick the trigger price",
        body: "A rule of thumb: for short-term trades, place the stop 5% to 10% below your entry. For longer-term holds where you expect normal volatility, 15% to 20% below entry is more appropriate. A stop that is too tight will get triggered by ordinary daily noise and force you out of good trades. A stop that is too wide defeats the point by letting large losses run.\n\nAvoid round numbers. Everyone else sets their stop at $100, $50, or $200, and this creates a cluster of resting orders that market makers and algorithmic traders love to hunt. Place yours at $198.75 or $99.20 instead — just below the psychological line but not on it. This one habit saves an enormous amount of money over a trading career.",
        example: "Worked example: You buy a starter at $150 and want to risk no more than 8%. Rather than placing your stop at exactly $138 (a round-ish number where others may cluster), place it at $137.25. If the stock dips to $138.50 in ordinary noise, you stay in the trade. If it truly breaks down through $138 and into $137, your exit fires and you are out with a loss of roughly $12.75 per share instead of watching it fall to $110.",
      },
      {
        heading: "The failure mode: gap-downs",
        body: "A stop-loss caps most losses but not all. The one scenario it cannot fully protect you against is a gap-down. This is when the market closes at one price, some catastrophic news breaks overnight (an ACL tear, a suspension, a shocking trade), and the market reopens far below your stop trigger.\n\nBecause a plain stop-loss converts into a market order the moment it is triggered, and because the first price available after a gap-down is well below your intended exit, your fill price will be terrible. Your $180 stop becomes a $150 sale. This is not the stop-loss failing; it is the market skipping over your price entirely. In the next lesson on stop-limit orders, you'll see how to add a floor to protect against exactly this scenario, at the cost of possibly not selling at all.",
        example: "Worked example: You bought at $200 and set a stop-loss at $180. During the game, the star player tears his Achilles. Overnight, betting and news cascade into a full sentiment crash. The market opens the next day at $150 and your stop-loss triggers instantly, selling at approximately $150. Your realized loss is $50 per share, not the $20 you had planned. That $30 extra loss is the gap-down cost.",
      },
      {
        heading: "The wick problem",
        body: "The other painful stop scenario is the 'wick.' Prices sometimes flash briefly to an extreme value on very thin volume, then snap back within seconds. On a chart these appear as long thin lines poking out of the candle body, hence the name. Your stop-loss sitting at that extreme gets executed on the wick, and moments later the stock is back where it was, without you.\n\nThe defense against wicks is to place your stop just far enough away from obvious support levels that ordinary flash-events do not reach it. Volatile players require wider stops. Rookies and injury-prone stars need more room to breathe. This is the tension in stop-loss placement: too tight and you get wicked out constantly, too wide and losses run large.",
      },
      {
        heading: "Bracket thinking",
        body: "Professional traders rarely place a stop-loss in isolation. They set it alongside a take-profit above the entry, creating a 'bracket.' The moment they enter a position, both the maximum loss and the target gain are locked in. Everything after that is patience. Either the take-profit fires and you have a winning trade, or the stop-loss fires and you have a small, controlled loss.\n\nThis is called 'defining your risk before you take it.' Notice how different that is from the beginner instinct of 'I'll figure out when to sell later.' Later never comes on your terms. Later comes on the market's terms, usually at the worst possible moment. Set both ends of your bracket at the same time you buy.",
      },
    ],
    quiz: [
      {
        prompt: "You buy a player at $200 and set a stop-loss at $180. Overnight, a scandal drops. The stock opens at $150. What happens?",
        choices: [
          "You automatically sell at $180 — the stop protected you",
          "The stop cancels because the price gapped past the trigger",
          "The stop triggers and you sell near $150 (the next available price)",
          "You keep holding — stops only fire during market hours",
        ],
        correctIndex: 2,
        explanation:
          "A plain stop-loss becomes a market order once triggered. When price gaps past your trigger, you sell at whatever the market offers next — here, around $150. This is why gap-downs are dangerous even with stops.",
      },
      {
        prompt: "Why do experienced traders avoid placing stop-loss triggers at round numbers like $100 or $50?",
        choices: [
          "Round numbers are illegal for stop-loss orders",
          "Stops cluster there, and market makers hunt those clusters",
          "The exchange rounds prices down so stops fill worse",
          "Round numbers are less accurate for accounting purposes",
        ],
        correctIndex: 1,
        explanation:
          "Round numbers attract heavy clusters of stops. Algorithmic and institutional traders can profitably 'sweep' the level, triggering the stops and then buying back cheaper. Setting yours just off the round number avoids being lunch.",
      },
      {
        prompt: "The main behavioral benefit of using a stop-loss is:",
        choices: [
          "It guarantees you never lose money on a trade",
          "It removes emotion from the sell decision by pre-committing to a rule",
          "It automatically doubles your position when losses occur",
          "It converts your position into a dividend-paying stock",
        ],
        correctIndex: 1,
        explanation:
          "Stops are a pre-commitment device. You decide your maximum acceptable loss while calm, and the market enforces it when you are not. This bypasses the freeze-and-hope reflex that destroys beginner accounts.",
      },
      {
        prompt: "You buy at $100. Which of these is the smartest stop-loss placement for a short-term trade?",
        choices: [
          "$99 — a tight 1% stop to minimize losses",
          "$50 — half the entry price to give it room",
          "$92.75 — around 7% below entry, just off a round number",
          "$100 — right at entry so you exit if it flatlines",
        ],
        correctIndex: 2,
        explanation:
          "5-10% below entry is a reasonable short-term rule of thumb. Placing it just off a round number ($92.75 instead of $93 or $92.50) reduces the odds of getting wicked out on a cluster hunt.",
      },
      {
        prompt: "'Bracket thinking' means:",
        choices: [
          "Only trading in tax-advantaged brackets",
          "Setting a stop-loss below entry AND a take-profit above entry when you open a position",
          "Buying two of every stock at once",
          "Watching a stock in three different time frames simultaneously",
        ],
        correctIndex: 1,
        explanation:
          "A bracket order defines both the maximum loss and the target gain the moment the position is opened. It converts trading from open-ended emotional decisions into a rule-based system: one exit fires, the other cancels.",
      },
    ],
  },
  {
    id: "stop-limit",
    title: "Stop-Limit Orders",
    subtitle: "A stop-loss with a floor on the fill price",
    emoji: "🎯",
    minutes: 5,
    hero: stopLimitImg,
    steps: [
      {
        heading: "The upgrade over stop-loss",
        body: "A stop-limit order uses two prices instead of one: a stop trigger, and a limit price. The trigger tells the broker when to wake up. The limit tells the broker the worst price you are willing to accept once it has woken up. Once the stop is triggered, the order becomes a limit sell order — it will not fill below your limit price, period.\n\nThis matters most in exactly the scenario where a plain stop-loss fails: a gap-down. If your stop is $180 and your limit is $175, and the market opens at $150, the order sits patiently at $175 and waits. It might fill if the stock recovers to $175 or higher. It might sit forever. Either way, you did not sell at $150.",
      },
      {
        heading: "The tradeoff you are accepting",
        body: "Stop-limits have a very real cost, and it is critical you understand it before using them. In a true crash, price will blow past your limit and never come back. Your order will not fill. You are left holding a stock that has lost half its value, or more. The stop-limit did exactly what it was designed to do — it refused to sell at a bad price — but the outcome is that you still own the disaster.\n\nThis is the essential tradeoff: stop-loss guarantees you get out but not at what price. Stop-limit guarantees the price but not that you get out. Which one is right depends on the position, the news environment, and how much you would regret an unfilled order versus a bad fill.",
      },
      {
        heading: "When to prefer stop-limit",
        body: "Stop-limit orders shine in three specific situations. First, illiquid names: players with thin trading volume can produce ugly fills when a stop-loss converts to a market order because there simply aren't enough resting buyers to catch the sale. A limit protects you from being the seller at a bottom of an air pocket.\n\nSecond, high-drama moments: earnings, playoff games, injury reports, trade deadlines. These events routinely cause gap moves, and a plain stop-loss will hand you the worst possible price. Third, positions you actually want to hold through some volatility: if you would rather keep the shares than sell them at a random flash-crash price, the stop-limit lets you say 'wake me up at this price, but only sell if you can get me at least this good a fill.'",
        example: "Worked example: You short an overhyped rookie at $80, set a stop-loss trigger at $85 and a stop-limit price at $86. The rookie posts a monster game and the price gaps overnight to $95. With a plain stop-loss, you would have been bought in at $95, a $15 loss. With the stop-limit, the order refuses to fill because the market never touched $86 or better — you still hold the short. You now have to decide manually: cover here at $95 and take the pain, or hold and hope for a reversion. The stop-limit did not save you money, but it kept the decision in your hands.",
      },
      {
        heading: "How to size the gap between trigger and limit",
        body: "The distance between your stop trigger and your limit price is a dial you can tune. A tight gap ($180 trigger, $179 limit) barely differs from a plain stop-loss — it will fill in most cases, and only fail in true crashes. A wide gap ($180 trigger, $170 limit) is much more willing to accept a bad fill in exchange for a higher probability of actually executing.\n\nA reasonable default in EBK is a 1-2% gap between trigger and limit. In calm markets this behaves nearly identically to a stop-loss. In violent markets it prevents you from being fed to the wolves at the opening print. Widen the gap when you value execution over price, narrow it when you value price over execution.",
      },
      {
        heading: "The dangerous middle ground to avoid",
        body: "There is one common misuse of stop-limits: setting the trigger and the limit at exactly the same price. This provides essentially no protection at all. In any real breakdown the market will trade below both prices in the same instant, and your order will not fill because it is asking for a limit price the market has already passed. You get the worst of both worlds: no protection and no execution.\n\nAlways set the limit at least a small distance below the trigger. If you want equal-price behavior, use a plain stop-loss instead. Stop-limit is only worth the extra complexity when the gap between the two numbers is doing real work.",
      },
    ],
    quiz: [
      {
        prompt: "You set a stop-limit on a player: trigger $80, limit $78. The stock crashes overnight and opens at $65. What happens?",
        choices: [
          "You sell at $65 — the next available price",
          "You sell at $78 — the limit price",
          "The order sits UNFILLED — you still own the shares at $65",
          "The trigger cancels because prices moved too fast",
        ],
        correctIndex: 2,
        explanation:
          "Because the market opened below your $78 limit, the order cannot fill (a limit sell requires $78 or better). You keep the shares. This is the tradeoff — better than an ugly $65 fill, but you are still exposed.",
      },
      {
        prompt: "The core tradeoff of stop-limit vs stop-loss is:",
        choices: [
          "Stop-limit is always cheaper in commission",
          "Stop-loss guarantees execution; stop-limit guarantees price",
          "Stop-limit only works overnight",
          "Stop-loss only fires during earnings season",
        ],
        correctIndex: 1,
        explanation:
          "A plain stop-loss will always get you out, but possibly at a bad price. A stop-limit will always get you at least your limit price, but may not fill at all. Choose based on which pain you can least afford.",
      },
      {
        prompt: "Why is stop-limit usually a bad idea in a fast-moving, high-conviction downtrend?",
        choices: [
          "Because limit orders are only valid for one hour",
          "Because the price can crash right through your limit, leaving you unfilled while the stock keeps falling",
          "Because the exchange charges a fee for unfilled limits",
          "Because limits automatically double the position on trigger",
        ],
        correctIndex: 1,
        explanation:
          "In a true crash, the market blows past your limit price and never returns. Your order sits unfilled and the loss compounds while you hold. Stop-limit is a poor choice when getting OUT quickly matters more than getting a good price.",
      },
      {
        prompt: "Which scenario is a strong fit for a stop-limit rather than a plain stop-loss?",
        choices: [
          "A liquid superstar with heavy daily volume in a calm market",
          "An illiquid rookie right before a suspected earnings-style news event",
          "An index-tracking ETF held for retirement",
          "Any position under $1 in price",
        ],
        correctIndex: 1,
        explanation:
          "Stop-limits shine in illiquid names during news-driven events, where plain market fills can be catastrophically bad. The limit price acts as a floor against a flash-crash execution.",
      },
      {
        prompt: "Setting the stop-limit trigger and the limit at exactly the same price:",
        choices: [
          "Is the safest possible configuration",
          "Behaves identically to a stop-loss with better commissions",
          "Often produces no protection and no execution in real breakdowns",
          "Is required by the exchange for all stop-limit orders",
        ],
        correctIndex: 2,
        explanation:
          "If the trigger and limit are equal, any real move breaks through both prices at once and the order cannot fill. This is the worst of both worlds — use either a wider gap or a plain stop-loss instead.",
      },
    ],
  },
  {
    id: "take-profit",
    title: "Take-Profit Orders",
    subtitle: "Locking in gains before greed reverses them",
    emoji: "💰",
    minutes: 5,
    hero: takeProfitImg,
    steps: [
      {
        heading: "The bookend of a stop-loss",
        body: "A take-profit order is a resting sell order placed above the current price. When the stock rallies to your target, the order fires automatically, closes the position, and books the gain. It is the mirror image of a stop-loss: instead of protecting against downside, it protects against upside that turns into a giveback.\n\nGreed is the profit-side version of fear. When a trade goes your way, your brain generates a very predictable script: 'It just went from $100 to $130. It might go to $160. Let me hold a bit longer.' Sometimes it does. More often, you watch the stock roundtrip back to $95 and wonder how you turned a winning trade into a losing one. A take-profit removes that internal argument by executing your plan when the plan says to execute.",
      },
      {
        heading: "The bracket trade in practice",
        body: "Combining a stop-loss below entry with a take-profit above entry creates a bracket. The moment you press buy, both exits are already in the market. There is no second decision to make. Either the take-profit fires and you have a win, or the stop-loss fires and you have a small, controlled loss. This is the operational form of professional trading.\n\nBracket trading forces you to think about outcomes before commitments. If your take-profit target is only $2 above entry and your stop is $10 below entry, you have designed a losing trade — you would need to be right five times to make up for one loss. Simply constructing the bracket exposes bad trade design that pure buy-and-hope thinking hides.",
        example: "Worked example: You buy at $100. You set a stop-loss at $90 (a $10 downside per share). You set a take-profit at $130 (a $30 upside per share). The reward-to-risk ratio is 3:1. Even a modest 40% win rate on similar setups is profitable over time, because your average winner ($30) is three times your average loser ($10).",
      },
      {
        heading: "The 'risk 1 to make 2 or 3' rule",
        body: "The most durable rule in position sizing is that your target should be at least twice your risk, and ideally three times. If your stop-loss is 10% below entry, place your take-profit at least 20% above entry. This asymmetry is what makes trading profitable in the long run. Nobody wins every trade. What separates good traders from bad ones is that their winners are bigger than their losers, and that geometry is baked into the bracket.\n\nThe alternative — targets equal to stops, or worse, targets smaller than stops — is a mathematical trap. Even a 60% win rate gets ground down by fees and slippage when your winners and losers are the same size. Wall Street calls trades with targets smaller than stops 'picking up nickels in front of a steamroller.' The nickels feel good until the day the steamroller catches you.",
      },
      {
        heading: "The scenario where take-profit shines",
        body: "The moment a take-profit truly earns its keep is a rally-then-crash pattern. Price rips higher into your target on hype or a news pop, hits your limit, sells you out, and then reverses violently as the news is priced in or a follow-up disappointment lands. You are already flat and counting the gain while other traders are watching the reversal chew through their unrealized profit.\n\nThis is not a rare pattern. It is one of the most common shapes in markets, especially in reactive plays like injury clearances, hot-streak headlines, and playoff performances. A take-profit sitting quietly above the market catches these rallies while you are asleep or at work, and delivers the gain without asking you to be online at the exact peak.",
        example: "Worked example: You buy at $100, stop-loss at $90, take-profit at $130. Over the next week the stock rallies to $131 on a viral highlight, your take-profit fires and you exit at $130. The next day a follow-up report is disappointing and the price falls to $85. Your realized gain is +$30 per share. A trader without the take-profit was holding at the $131 peak, watched it fall, hoped for a bounce, and might now be sitting on a loss.",
      },
      {
        heading: "When to move the target",
        body: "Take-profits do not have to be static. Advanced traders 'trail' the take-profit upward as the price rallies. If you bought at $100 with a $130 target and the stock is now at $125, you might move your target to $145 and drag your stop up to $115. This locks in a portion of the gain while giving the trade room to run.\n\nThe risk is over-managing: constantly nudging the target upward is a disguised version of the same greed problem take-profits are meant to solve. A good rule is to only trail your levels on a definable event — a breakout above a resistance level, a strong new game, positive news — not on a hope that the trend will keep going. Move the target when new information justifies it, and only then.",
      },
    ],
    quiz: [
      {
        prompt: "You buy at $100, set stop-loss at $90 and take-profit at $130. Over the next week price hits $131, then falls to $85. What is your realized P&L?",
        choices: [
          "-$15 per share — you got stopped out at $85",
          "+$30 per share — you sold at $130 before it fell",
          "$0 — both orders cancel each other",
          "+$31 per share — you sold at the exact top",
        ],
        correctIndex: 1,
        explanation:
          "The take-profit fired first when price crossed $130. You were already out of the position when the crash to $85 happened. Bracket orders lock in the first outcome that hits.",
      },
      {
        prompt: "The rationale for placing a take-profit at least 2× the distance of your stop-loss is:",
        choices: [
          "Regulators require a 2:1 ratio",
          "Your average winner needs to outweigh your average loser to make money over many trades",
          "Take-profits do not work at closer distances",
          "It reduces your tax liability",
        ],
        correctIndex: 1,
        explanation:
          "This is the risk-to-reward geometry that makes trading systems profitable long-term. Bigger winners than losers means even a mediocre win rate is net positive.",
      },
      {
        prompt: "'Trailing a take-profit' means:",
        choices: [
          "Cancelling the take-profit when the trade moves against you",
          "Moving the target price upward as the position gains, ideally on defined events",
          "Doubling the target every hour",
          "Copying another trader's take-profit exactly",
        ],
        correctIndex: 1,
        explanation:
          "Trailing lets a strong trade keep running while locking in more of the current gain. Best done on identifiable events (breakouts, news) rather than pure hope.",
      },
      {
        prompt: "Setting a take-profit smaller than your stop-loss is:",
        choices: [
          "Standard practice for beginners",
          "Mathematically a losing strategy over many trades, called 'nickels in front of a steamroller'",
          "The safest form of trading",
          "Required for short positions",
        ],
        correctIndex: 1,
        explanation:
          "Winners smaller than losers means you have to be right on most trades just to break even. It looks safe (frequent small wins) until one full-size loss wipes out weeks of gains.",
      },
      {
        prompt: "The primary behavioral role of a take-profit is to:",
        choices: [
          "Prevent hackers from stealing profits",
          "Silence the greed reflex that turns winners into givebacks",
          "Increase your leverage automatically",
          "Force the market to move higher",
        ],
        correctIndex: 1,
        explanation:
          "Take-profits close winning trades on your rule, not on the market's mood. This bypasses the 'let me hold a bit longer' impulse that repeatedly turns 30% winners into 0% roundtrips.",
      },
    ],
  },
  {
    id: "limit-buy",
    title: "Limit-Buy Orders",
    subtitle: "Bidding your price instead of the market's",
    emoji: "🪝",
    minutes: 5,
    hero: limitBuyImg,
    steps: [
      {
        heading: "Market buy versus limit buy",
        body: "A market buy grabs shares at the best price offered right now. You do not care what the price is; you just want in. This is fast, guaranteed to fill, and often the worst price of the day. Every liquidity provider on the other side of your trade is delighted to sell to a market buyer, because the market buyer accepts whatever they are offered.\n\nA limit buy is different: it is a standing bid. You tell the broker 'I will buy up to 20 shares of this player, but only if I can get them at $92 or lower.' The order sits in the book waiting. If the price comes down to your bid, you get filled. If the price never touches your bid, nothing happens and no money moves.",
      },
      {
        heading: "The discipline benefit",
        body: "Limit-buy is one of the strongest antidotes to FOMO buying that Wall Street has ever invented. FOMO — fear of missing out — is the emotional state that gets beginners to hit market-buy at prices they know are inflated. You do your research, decide the player is 'worth $92,' walk away for an hour, come back, and the price is $98. You buy anyway because you cannot bear to miss the move. Two days later the price is $89 and you have a paper loss on a trade you were supposed to enter at a discount.\n\nA limit-buy interrupts this loop. You set the price you would actually pay while calm, and the market either comes to you or it does not. When it does not come, the discipline is watching the trade go without you. This is the emotional cost of limit orders, and it is exactly the trade-off that makes them work.",
        example: "Worked example: You analyze a player and decide his fair value is $92 based on his season averages. Current price is $105. You place a limit-buy at $92 good-for-30-days. If the price dips to $92 (perhaps on a temporary injury scare), you get filled at your target. If it never dips, you sit out, but you also never overpaid.",
      },
      {
        heading: "How to pick the limit price",
        body: "The best limit prices are anchored to something real, not to what you 'hope' the price will drop to. Use the 52-week trend line, a moving average, a recent support level, or a fundamental fair-value estimate. If the current price is $105 and your fair value analysis says $92, you can bid at $92, or split the difference and bid at $98 to increase your fill probability at the cost of paying more.\n\nThe worst way to pick a limit price is 'a nice round low number.' Bidding at $50 for a stock trading at $105 is essentially the same as not bidding at all. Your bid needs to be reachable during normal market conditions to have any meaningful chance of firing.",
      },
      {
        heading: "The tradeoff: you might miss the trade",
        body: "The failure mode of a limit-buy is missing the move entirely. Your bid at $92 sits unfilled while the stock rallies from $105 to $140. You watched the exact scenario you had in mind, and you are on the sidelines because the price never dipped to your number. This is not a bug; it is the point. You chose discipline over participation, and the market chose to reward the participants instead.\n\nThis is worth internalizing before you use the tool: limit-buy is a bet not just on the direction but on the path. You are saying 'the price will fall first, THEN rise.' If the path is 'rise first, then fall, then rise more,' your limit-buy will either fire during the middle dip (good) or never (bad). There is no way to win both the discipline game and the participation game at the same time.",
      },
      {
        heading: "Time-in-force: GTC versus DAY",
        body: "Every limit order has a lifetime. A DAY order expires at market close if it has not filled. A GTC ('Good-Til-Cancelled') order stays alive until you cancel it or, at most brokers, up to 60-90 days. In EBK, pending orders carry an expiry that behaves like GTC by default.\n\nUse DAY for tactical bids around news events, where the scenario is 'if it dips today on the news, I want in.' Use GTC for patience bids, where the scenario is 'if it dips any time in the next month, I want in.' Both are legitimate tools; the choice depends on whether the setup is a short-term catalyst or a longer patience trade.",
      },
    ],
    quiz: [
      {
        prompt: "Current price is $105. You place a limit-buy at $98. The stock dips to $99, bounces to $115. What happened?",
        choices: [
          "You bought at $99 and it worked out",
          "You bought at $98 automatically",
          "Your order never filled — you missed the trade",
          "You bought at $115 when the order retriggered",
        ],
        correctIndex: 2,
        explanation:
          "$99 is above your $98 limit — the market never actually came to your price. Your order sat waiting and never filled. This is the classic limit-buy tradeoff: discipline can cost you missed trades.",
      },
      {
        prompt: "The main psychological role of limit-buy is:",
        choices: [
          "It forces the market to give you a discount",
          "It prevents FOMO by pre-committing to the price you would actually pay",
          "It doubles your position for free",
          "It hides your identity from other traders",
        ],
        correctIndex: 1,
        explanation:
          "Limit-buy locks in your calm analysis of what a stock is worth. When the price runs higher on hype, you cannot chase it, because your bid is already set at your rational number.",
      },
      {
        prompt: "You expect a player's price to drop temporarily on injury news, then recover. Which is the best fit?",
        choices: [
          "Market buy immediately at the current price",
          "Limit-buy set below current price, GTC, so it fires if the dip happens",
          "Stop-loss above the current price",
          "Sell the position and go to cash",
        ],
        correctIndex: 1,
        explanation:
          "The setup is 'dip first, recover later.' A limit-buy below current price is the exact tool: it fires on the dip and does nothing if the dip never happens.",
      },
      {
        prompt: "The main risk of a limit-buy is:",
        choices: [
          "The order might fill at a higher price than you set",
          "The order might never fill and you miss the entire rally",
          "The exchange charges 5% just to place it",
          "It automatically converts into a short position",
        ],
        correctIndex: 1,
        explanation:
          "A limit-buy only fills at your price or better. If price never touches your bid, the order sits forever and you miss the move — the classic 'left at the station' outcome.",
      },
      {
        prompt: "Which is the WORST way to set a limit-buy price?",
        choices: [
          "Just below a recent support level",
          "Around a fair-value estimate based on production metrics",
          "At the 52-week low",
          "At a random low round number far from the current price",
        ],
        correctIndex: 3,
        explanation:
          "A random low round number is almost never reached in normal trading, making the limit-buy effectively an order that will never fill. Anchor your bid to a real technical or fundamental level.",
      },
    ],
  },
  {
    id: "short-sell",
    title: "Short Selling",
    subtitle: "Profiting when prices fall — with unlimited risk",
    emoji: "📉",
    minutes: 8,
    hero: shortSellImg,
    steps: [
      {
        heading: "The trade is backwards",
        body: "Short selling reverses the normal order of a trade. Instead of 'buy low, sell high,' a short is 'sell high, buy low' — with the sell coming first. The mechanic works like this: you borrow shares from the broker, you sell those borrowed shares in the market right now at the current price, and later you buy the shares back and return them to the broker. Your profit is the difference between the higher sale price and the lower buyback price.\n\nThis feels strange the first few times, because you are selling something you do not own. But brokers hold shares on your behalf in a lending pool, and shorting them out is a routine transaction. From your account's perspective, when the short opens you receive cash from the sale; when the short closes you spend cash to buy back the shares.",
      },
      {
        heading: "A concrete numerical example",
        body: "You believe a rookie is overhyped after a viral highlight and expect his price to drop when the hype fades. You short 10 shares at $100. Immediately you receive $1,000 in cash (10 shares × $100). Your account also shows a short position of −10 shares.\n\nA week later the hype dies down and the price falls to $80. You cover the short: you buy 10 shares at $80, spending $800, and return them to the broker. You keep the $200 difference. That is the winning path.\n\nBut consider the losing path. If instead the rookie explodes for 50 points in his next game and the price rockets to $150, you now need $1,500 to close the position. You have only the original $1,000 in cash from the sale, so you are $500 in the hole. Your realized loss when you cover is −$500.",
        example: "Worked example: Short 20 shares at $50 → you receive $1,000. Broker requires you to post 150% collateral, so $1,500 of your buying power is locked up as insurance. Scenario A: price falls to $40. Cover cost = $800. Profit = $200. Scenario B: price rises to $65. Cover cost = $1,300. Loss = $300, eating into your locked collateral.",
      },
      {
        heading: "Why short selling is uniquely dangerous",
        body: "When you buy a stock the traditional way, your maximum possible loss is 100% — the stock can go to zero, and no lower. Your worst case is bounded. When you short a stock, the mechanics flip: the price has no upper limit. A player who dominates the playoffs, wins an MVP, or gets traded to a superteam could double, triple, or five-x overnight. And you would owe every dollar of that appreciation.\n\nWall Street's canonical example is the Volkswagen short squeeze of 2008, when the stock briefly went from about €200 to over €1,000 in two days as short sellers scrambled to cover. Traders who had shorted at €200 saw their positions lose 400% or more of their initial capital in less than 48 hours. This is why short selling is not for casual play. The math is asymmetric in a way that ordinary buying is not.",
      },
      {
        heading: "Margin and collateral",
        body: "Because losses on a short can exceed the cash you received from the initial sale, brokers require you to post collateral — extra cash locked in your account as insurance. A typical requirement is 150% of the short's notional value. Short $1,000 worth of stock, and $1,500 of your buying power is set aside as protection.\n\nAs the price moves against you, the broker watches your account equity shrink. If your losses eat far enough into the collateral, you get a margin call: deposit more cash immediately or the broker forcibly buys back your short at whatever price is available, locking in the loss whether you want it or not. Margin calls in real markets are ruthless — the broker's algorithm does not care about your thesis, only about protecting itself from your default.",
      },
      {
        heading: "When shorting makes sense",
        body: "Good shorts are not 'this stock is already high, so it must come down.' That is not a thesis, it is anchoring. Good shorts are grounded in a specific reason the price should fall: a player entering a bad matchup stretch, an injury that will suppress production for a defined window, a rookie whose sample-size hype is about to collide with regression, a veteran playing on a bad team with declining minutes.\n\nA well-constructed short has an entry, a stop-loss ABOVE entry (not below — the direction is inverted), and a target price below entry where you will cover for profit. The stop-loss placement is what caps the unlimited-risk problem. A stop 10-15% above your short entry limits the disaster in the same way a stop-loss below a long entry limits a normal position's downside.",
      },
      {
        heading: "The short squeeze",
        body: "The nightmare scenario for a short seller is a short squeeze. When a heavily-shorted stock starts rising, some shorts begin to lose money and are forced to cover by buying shares back. That buying pushes the price higher, which forces more shorts to cover, which pushes the price higher again. The cascade can be violent, moving the stock 30%, 50%, or 100% in hours.\n\nInside EBK the mechanic is simulated but real. A player with heavy short interest who suddenly puts together a big performance can rip through your stop and keep going, especially if the game is prime-time and sentiment flips fast. Never short a name where the reason it is 'cheap' is that everyone else is already short — the setup is a squeeze waiting to happen.",
      },
      {
        heading: "The disciplined short-seller's checklist",
        body: "Before opening any short position, run through five questions. First: what specific event or condition will cause the price to fall, and on what timeline? Second: where is my stop-loss ABOVE the entry, and can I actually afford that loss if it fires? Third: what is my cover target below entry? Fourth: what is my reward-to-risk ratio, and is it at least 2:1? Fifth: is the position size small enough that a full loss will not blow up my account?\n\nIf any of these questions has a weak answer, do not take the short. Longs can survive sloppy execution because their downside is bounded at 100%. Shorts cannot. The math of unlimited upside on the short means one bad trade can undo a year of good ones, and the only defense is process.",
      },
    ],
    quiz: [
      {
        prompt: "You short 20 shares at $50. You post $1,500 collateral. The stock rallies to $65. Which statement is true?",
        choices: [
          "You made a $300 profit — the price moved 30%",
          "You have an unrealized LOSS of $300 and your collateral is shrinking",
          "You have to buy back immediately — margin call is automatic",
          "You keep the $1,000 you got when selling short",
        ],
        correctIndex: 1,
        explanation:
          "You sold high at $50 hoping to buy back low, but now buying back would cost $65 × 20 = $1,300 vs the $1,000 you received. That is an unrealized $300 loss eating into your $1,500 collateral. Keep going and you will get a margin call.",
      },
      {
        prompt: "The maximum theoretical loss on a short position is:",
        choices: [
          "100% of your initial investment",
          "50% of your initial investment",
          "Unlimited — the stock's price has no upper cap",
          "Zero, because the broker absorbs all losses",
        ],
        correctIndex: 2,
        explanation:
          "When you buy, max loss is 100% (price goes to zero). When you short, the price can rise without limit, and you owe every dollar of that appreciation. This asymmetry is why shorts require stop-losses above entry.",
      },
      {
        prompt: "A short squeeze is:",
        choices: [
          "A tax deduction on short-term losses",
          "A cascade where short sellers are forced to buy back into a rising price, fueling more buying",
          "A special order type that shorts and longs simultaneously",
          "The compression of trading hours during holidays",
        ],
        correctIndex: 1,
        explanation:
          "As price rises, some shorts get stopped out and are forced to cover by buying. That buying lifts the price further, forcing more shorts to cover, and so on. The feedback loop can rip a stock 30-100% in hours.",
      },
      {
        prompt: "You short a player at $80 and want to cap your loss at ~15%. Where should the stop-loss go?",
        choices: [
          "At $68 — 15% below entry",
          "At $92 — roughly 15% ABOVE entry",
          "At $0 — shorts do not need stops",
          "At $80 — right at entry",
        ],
        correctIndex: 1,
        explanation:
          "Shorts profit when price falls, so losses come from price RISING. The stop must sit above the entry. A stop 15% above $80 is at $92 — cover and take the loss if price gets there.",
      },
      {
        prompt: "Which of these is the STRONGEST setup for a short?",
        choices: [
          "'The stock has been going up for a while, so it must come down'",
          "'A veteran is entering a defined 3-week stretch of tough matchups with likely reduced minutes'",
          "'Everyone I know is short this name, and it is already at a 52-week low'",
          "'The player just won MVP'",
        ],
        correctIndex: 1,
        explanation:
          "A good short has a specific catalyst on a defined timeline. Choice B has both. Choice A is anchoring, C is squeeze-bait, and D is shorting a positive momentum event.",
      },
    ],
  },
];
