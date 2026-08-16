import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy · EBK" },
      { name: "description", content: "How EBK collects, uses, stores, and protects your personal information." },
    ],
  }),
  component: Privacy,
});

const UPDATED = "July 10, 2026";

function Privacy() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/70 border-b border-border">
        <div className="mx-auto max-w-2xl flex items-center px-4 py-3">
          <button onClick={() => navigate({ to: "/account" })} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" /> Back
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8 space-y-6 text-sm leading-relaxed text-foreground/85">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Privacy Policy</h1>
          <p className="mt-1 text-xs text-muted-foreground">Last updated: {UPDATED}</p>
        </div>

        <p>
          EBK ("EBK", "we", "us") is a fantasy sports simulation. This policy explains what personal
          information we collect when you use the EBK app and website, how we use it, who we share it
          with, and the choices you have. EBK is a simulation game only — no real money is wagered,
          traded, or won, and no real securities are transacted.
        </p>

        <Section title="1. Information we collect">
          <ul className="list-disc pl-5 space-y-1.5">
            <li><b>Account data</b> you provide: email address, username, password (stored hashed), and your chosen title.</li>
            <li><b>Gameplay data</b> we generate: your simulated portfolio, transactions, watchlists, league memberships, chat messages, lesson progress, and in-app "EBK-Bucks" balance.</li>
            <li><b>Device and diagnostic data</b>: app version, operating system, crash logs, and non-precise usage events (screens viewed, buttons pressed) used to improve reliability.</li>
            <li><b>Public sports data</b> about real NBA players (names, teams, headshots, box scores). This is not your personal data.</li>
          </ul>
          <p className="mt-2">We do <b>not</b> collect precise location, contacts, photos, health data, or financial account information. We do not process real payments in the app.</p>
        </Section>

        <Section title="2. How we use it">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Operate your account, sync your portfolio across devices, and power leagues and leaderboards.</li>
            <li>Send critical service messages (password resets, security alerts).</li>
            <li>Detect abuse, fraud, and violations of the Terms.</li>
            <li>Improve gameplay, fix bugs, and measure feature usage in aggregate.</li>
          </ul>
          <p className="mt-2">We do not sell your personal information, and we do not use it for cross-app advertising or "tracking" as defined by Apple's App Tracking Transparency framework. EBK does not present an ATT permission prompt because it does not track you.</p>
        </Section>

        <Section title="3. Legal bases (EEA / UK users)">
          Where GDPR applies, we process your data under (a) performance of a contract to provide the app to you, (b) our legitimate interest in operating and securing the service, and (c) your consent where required.
        </Section>

        <Section title="4. Sharing">
          We share personal data only with:
          <ul className="list-disc pl-5 space-y-1.5 mt-1">
            <li><b>Infrastructure providers</b> that host our backend, database, and authentication under contract, bound to confidentiality and security terms.</li>
            <li><b>Other users</b>, but only content you make public in the app: your username, active title, public "Trading strategy" bio, league messages, and league leaderboard standings.</li>
            <li><b>Law enforcement or regulators</b> where legally required, or to protect the rights and safety of EBK and its users.</li>
          </ul>
          We never sell your data and we do not share it with data brokers.
        </Section>

        <Section title="5. Retention">
          We keep your account data for as long as your account is active. You can delete your account at any time from Account settings; we then delete or anonymize your personal data within 30 days, except where we must retain records to comply with law or resolve disputes.
        </Section>

        <Section title="6. Security">
          Data is transmitted over TLS and stored in an access-controlled managed database with row-level security policies scoped to your account. Passwords are hashed and never visible to us. No system is perfectly secure — please use a strong, unique password.
        </Section>

        <Section title="7. Children">
          EBK is not directed to children under 13 (or under 16 in the EEA/UK). We do not knowingly collect personal information from children. If you believe a child has provided us data, contact us and we will delete it.
        </Section>

        <Section title="8. Your rights">
          Depending on where you live (including under GDPR and the CCPA/CPRA), you may have the right to access, correct, delete, port, or restrict processing of your personal data, and to object to certain uses. You can exercise most of these directly in Account settings, or contact us at the address below.
        </Section>

        <Section title="9. Not investment advice">
          EBK is a simulation and a financial-literacy game. Prices, "shocks", and P&amp;L displayed in the app are synthetic and unrelated to any real security. Nothing in EBK is investment, legal, tax, or accounting advice.
        </Section>

        <Section title="10. Changes">
          We may update this policy. Material changes will be notified in-app before they take effect.
        </Section>

        <Section title="11. Contact">
          Questions or requests: <a className="text-primary underline" href="mailto:atulbhat313@gmail.com">atulbhat313@gmail.com</a>.
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-foreground mb-1.5">{title}</h2>
      <div>{children}</div>
    </section>
  );
}
