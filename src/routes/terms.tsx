import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service · EBK" },
      { name: "description", content: "The terms and conditions governing your use of the EBK fantasy sports simulation." },
    ],
  }),
  component: Terms,
});

const UPDATED = "July 11, 2026";

function Terms() {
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
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Terms of Service</h1>
          <p className="mt-1 text-xs text-muted-foreground">Last updated: {UPDATED}</p>
        </div>

        <p>
          These Terms of Service ("Terms") govern your access to and use of EBK
          ("EBK", "we", "us", "our"), a fantasy sports simulation delivered through
          our mobile app and website. By creating an account or using EBK you agree
          to these Terms. If you do not agree, do not use the service.
        </p>

        <Section title="1. Simulation only — no real money, no wagering">
          <p>
            EBK is a free-to-play simulation game. All balances, prices, holdings,
            portfolios, "EBK-Bucks", rewards, and returns shown in the app are
            fictional in-app values with no cash equivalent. EBK is not a
            broker-dealer, exchange, sportsbook, gambling operator, DFS operator,
            or provider of financial or investment advice. Nothing shown in EBK is
            an offer, solicitation, or recommendation to buy or sell any real
            security, derivative, or commodity.
          </p>
        </Section>

        <Section title="2. Eligibility">
          <p>
            You must be at least 13 years old (or the minimum age required in your
            jurisdiction) to create an account. If you are under 18 you must have
            permission from a parent or legal guardian. You are responsible for
            keeping your login credentials confidential and for all activity that
            occurs under your account.
          </p>
        </Section>

        <Section title="3. Not affiliated with the NBA, NBPA, or any team">
          <p>
            EBK is an independent product. It is not endorsed by, sponsored by,
            affiliated with, or otherwise connected to the National Basketball
            Association (NBA), the National Basketball Players Association (NBPA),
            any NBA team, or any player. Team names, player names, and statistics
            are used descriptively for identification purposes only.
          </p>
        </Section>

        <Section title="4. Your content and community rules">
          <p>
            You are responsible for content you post — usernames, bios, trade
            theses, league chat messages, and any other user-generated content.
            You agree not to post anything unlawful, harassing, hateful, sexually
            explicit, threatening, defamatory, or that infringes another person's
            rights. We may remove content and suspend or terminate accounts that
            violate these Terms, at our sole discretion.
          </p>
        </Section>

        <Section title="5. Acceptable use">
          <p>
            You agree not to (a) reverse-engineer, decompile, or attempt to
            extract source code from the app; (b) use bots, scrapers, or automated
            means to interact with EBK; (c) interfere with or disrupt the service,
            its servers, or its networks; (d) create multiple accounts to abuse
            rewards, allowances, or leaderboards; or (e) use EBK in violation of
            any applicable law.
          </p>
        </Section>

        <Section title="6. Intellectual property">
          <p>
            EBK, the EBK name and logo, and all software, graphics, and design
            elements are owned by EBK and protected by intellectual-property laws.
            We grant you a limited, revocable, non-exclusive, non-transferable
            license to use the app for personal, non-commercial purposes.
          </p>
        </Section>

        <Section title="7. Third-party services">
          <p>
            EBK relies on third-party services (authentication, hosting, analytics,
            crash reporting, sports statistics). Your use of those services is
            subject to their own terms and privacy policies. We are not
            responsible for third-party content or availability.
          </p>
        </Section>

        <Section title="8. Termination">
          <p>
            You may delete your account at any time from Account &rarr; Delete
            Account. We may suspend or terminate your access to EBK at any time,
            with or without notice, for any conduct we reasonably believe violates
            these Terms or is harmful to other users, us, or third parties.
          </p>
        </Section>

        <Section title="9. Disclaimers">
          <p>
            EBK is provided "as is" and "as available" without warranties of any
            kind, express or implied, including merchantability, fitness for a
            particular purpose, and non-infringement. We do not warrant that the
            service will be uninterrupted, error-free, secure, or that player
            prices or statistics will be accurate or timely.
          </p>
        </Section>

        <Section title="10. Limitation of liability">
          <p>
            To the maximum extent permitted by law, EBK and its officers,
            directors, employees, and agents will not be liable for any indirect,
            incidental, special, consequential, or punitive damages, or any loss
            of profits, goodwill, data, or other intangible losses, arising from
            or related to your use of the service. Because EBK is a free
            simulation with no real-money value at stake, our aggregate liability
            to you will not exceed one hundred U.S. dollars ($100).
          </p>
        </Section>

        <Section title="11. Changes to these Terms">
          <p>
            We may update these Terms from time to time. When we do, we will
            update the "Last updated" date above and, for material changes, notify
            you in-app. Continued use of EBK after changes take effect constitutes
            acceptance of the revised Terms.
          </p>
        </Section>

        <Section title="12. Governing law">
          <p>
            These Terms are governed by the laws of the State of California,
            United States, without regard to conflict-of-laws principles. You
            agree to the exclusive jurisdiction of the state and federal courts
            located in San Francisco County, California for any dispute arising
            from or related to these Terms or the service.
          </p>
        </Section>

        <Section title="13. Contact">
          <p>Questions? Email <a className="text-primary underline" href="mailto:atulbhat313@gmail.com">atulbhat313@gmail.com</a>.</p>
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground mb-2">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
