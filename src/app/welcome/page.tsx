import type { Metadata } from "next";
import { ArrowRight, Brain, CalendarCheck, CalendarDays, Check, Eye, Lock, Sunrise, Target, Trash2, UsersRound, WandSparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ApprovalDemo } from "@/components/landing/ApprovalDemo";
import { Mascot } from "@/components/Mascot";

const title = "NEXUS OS | Plan your day, approve the work";
const description = "Tasks, calendar, goals and notes in one place, with AI agents that draft what comes next and wait for your approval.";

export const metadata: Metadata = { title, description, openGraph: { title, description, type: "website", siteName: "NEXUS OS" }, twitter: { card: "summary_large_image", title, description } };

// The GitHub Pages build is the demo itself. Everywhere else, the demo is that site.
const isStatic = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";
const DEMO = isStatic ? "/" : "https://aqkprogrammer.github.io/nexus-os/";
const REPO = "https://github.com/aqkprogrammer/nexus-os";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const STEPS = [
  { title: "Put everything in one place", text: "Press C anywhere to jot a note. It becomes a task, an event, a memory or an idea. Your Google Calendar shows up beside it." },
  { title: "Hand a task to an agent", text: "Agents draft emails, plans and research using the data you let them read. If something's missing, they leave a blank rather than guess." },
  { title: "Approve what's right", text: "You see exactly what approving will do before you press it, and you get a few seconds to undo it." },
];

const FEATURES = [
  { icon: Sunrise, title: "Morning Brief", text: "Your open priorities, the approvals waiting for you and your unread email, on one screen." },
  { icon: CalendarCheck, title: "Life Planner", text: "Repeating tasks, reminders, routines and a week you can drag around. Unfinished tasks move to today by themselves." },
  { icon: WandSparkles, title: "AI agents", text: "Ten specialists that draft, plan and research. They can't send, buy or book anything." },
  { icon: Brain, title: "AI Brain", text: "Notes, promises, receipts and PDFs, searchable by meaning. Ask a question and the answer draws on them." },
  { icon: Target, title: "Goal Intelligence", text: "Describe an outcome and get milestones sized to your timeframe, then move the next one into today." },
  { icon: UsersRound, title: "Shared Spaces", text: "Shared goals and a shared calendar for family or a team, with editor and viewer roles." },
];

const CONTROLS = [
  { icon: Eye, title: "Private Mode", text: "One switch, and nothing is sent to AI. Everything else keeps working." },
  { icon: Lock, title: "Choose what AI remembers", text: "Let it use all your memories, only the ones you pin, or none." },
  { icon: CalendarDays, title: "Google stays out by default", text: "Calendar events and email subjects reach AI only if you switch that on." },
  { icon: Trash2, title: "Delete means delete", text: "Set memories to delete themselves, export everything, or delete your account." },
];

const FAQ = [
  { q: "Will it send emails or spend money for me?", a: "No. Agents only prepare work. Approving a result saves it to your workspace and adds its tasks, and nothing is sent to anyone." },
  { q: "Can I try it without an account?", a: "Yes. The live demo is the whole app filled with sample data. What you do there stays in your browser, and its AI replies are built in." },
  { q: "Where does my data go?", a: "Your workspace is stored in your account's database. When AI is on, the parts a request needs are sent to OpenAI with its storage option turned off. Private Mode stops those requests completely, and the audit log lists every one." },
  { q: "What doesn't work yet?", a: "Automation workflows are a preview: you can design one, but it doesn't run. Google Calendar and Gmail are read only, and other apps aren't connected yet." },
];

function Section({ id, title, intro, children }: { id?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-10 md:py-14">
      <h2 className="max-w-2xl text-3xl leading-tight font-bold tracking-tight md:text-4xl">{title}</h2>
      {intro && <p className="mt-3 max-w-2xl text-lg leading-8 text-fg-2">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Wordmark() {
  return (
    <span className="nx-wordmark text-2xl font-bold tracking-tight">
      <i className="pr-1 font-medium">Nexus</i>OS
    </span>
  );
}

const DemoLink = ({ className = "" }: { className?: string }) => (
  <a href={isStatic ? `${base}/` : DEMO} className={`nx-btn h-12 px-7 text-base ${className}`}>
    Try the live demo <ArrowRight className="size-4" />
  </a>
);

export default function WelcomePage() {
  return (
    <div className="nx-landing">
      <div className="nx-backdrop" aria-hidden />

      <header className="sticky top-0 z-20 border-b border-line/50 bg-ink/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5">
          <a href="#top" className="flex items-center gap-2.5" aria-label="NEXUS OS, back to top">
            <Mascot variant="head" className="w-10" title="" />
            <Wordmark />
          </a>
          <nav aria-label="Page" className="ml-auto hidden items-center gap-6 text-base text-fg-2 md:flex">
            <a href="#how" className="hover:text-fg">
              How it works
            </a>
            <a href="#features" className="hover:text-fg">
              Features
            </a>
            <a href="#privacy" className="hover:text-fg">
              Privacy
            </a>
            <a href="#access" className="hover:text-fg">
              Access
            </a>
          </nav>
          <Link href="/login" data-tone="ghost" className="nx-btn h-10 px-5 text-base max-md:ml-auto">
            Sign in
          </Link>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pt-12 pb-10 md:pt-20 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="nx-rise">
            <h1 className="max-w-3xl text-4xl leading-[1.1] font-bold tracking-tight md:text-6xl">Your day, planned. Your work, drafted. You decide.</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-fg-2 md:text-xl md:leading-9">
              NEXUS OS keeps your tasks, calendar, goals and notes in one place. Its AI agents draft what comes next, and their work waits for your approval.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DemoLink />
              <a href="#how" data-tone="ghost" className="nx-btn h-12 px-7 text-base">
                See how it works
              </a>
            </div>
            <p className="mt-4 text-base text-fg-3">No account needed. The demo uses sample data and stays in your browser.</p>
          </div>
          <Mascot className="mx-auto h-64 w-auto animate-float-sm max-lg:hidden" title="Nexus, the companion" />
        </section>

        <div className="mx-auto w-full max-w-6xl px-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- served as is, since the static build has no image optimizer */}
          <img
            src={`${base}/landing/dashboard.webp`}
            width={1600}
            height={834}
            alt="The NEXUS OS dashboard with sample data: the morning brief, approvals, analytics, goals, agents and the AI companion."
            className="h-auto w-full rounded-2xl border border-line shadow-[0_2rem_6rem_rgb(80_30_180_/_0.35)]"
          />
        </div>

        <Section id="how" title="From a loose note to finished work" intro="Three steps, and you're in control at each one.">
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="nx-card p-6">
                <span className="grid size-9 place-items-center rounded-full bg-nx-violet/25 text-base font-semibold text-nx-lilac">{i + 1}</span>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-base leading-7 text-fg-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Agents wait for your OK" intro="This is how the approval step works in the app. Try it.">
          <ApprovalDemo />
        </Section>

        <Section id="features" title="One workspace instead of six apps">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="nx-card p-6">
                <f.icon className="size-7 text-nx-lilac" strokeWidth={1.6} aria-hidden />
                <h3 className="mt-4 text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 text-base leading-7 text-fg-2">{f.text}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="privacy" title="Privacy controls that do what they say" intro="Every one is enforced on the server, not just hidden on the screen.">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <ul className="space-y-5">
              {CONTROLS.map((c) => (
                <li key={c.title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-nx-violet/20 text-nx-lilac">
                    <c.icon className="size-5.5" strokeWidth={1.7} aria-hidden />
                  </span>
                  <span>
                    <h3 className="text-lg font-semibold">{c.title}</h3>
                    <p className="text-base leading-7 text-fg-2">{c.text}</p>
                  </span>
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-img-element -- see above */}
            <img
              src={`${base}/landing/privacy.webp`}
              width={1200}
              height={625}
              loading="lazy"
              alt="The Privacy Vault, with Private Mode, the memories AI can use, Google data, auto delete and permissions for each agent."
              className="h-auto w-full rounded-2xl border border-line"
            />
          </div>
        </Section>

        <Section id="access" title="Free during early access">
          <div className="nx-card grid gap-6 p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <ul className="space-y-2 text-base text-fg-2">
                {["Every feature on this page", "Accounts are by invitation for now", "Export or delete your data whenever you like"].map((t) => (
                  <li key={t} className="flex items-center gap-3">
                    <Check className="size-5 shrink-0 text-nx-green" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3">
              <DemoLink />
              <Link href="/login" data-tone="ghost" className="nx-btn h-12 px-7 text-base">
                I have an invitation
              </Link>
            </div>
          </div>
        </Section>

        <Section title="Questions">
          <div className="divide-y divide-line/60 rounded-2xl border border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-4">
                <summary className="cursor-pointer text-lg font-medium">{f.q}</summary>
                <p className="mt-2 max-w-3xl text-base leading-7 text-fg-2">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>
      </main>

      <footer className="border-t border-line/50">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-8 text-base text-fg-3">
          <Wordmark />
          <span className="flex flex-wrap gap-x-6 gap-y-2 md:ml-auto">
            <a href={isStatic ? `${base}/` : DEMO} className="hover:text-fg">
              Live demo
            </a>
            <Link href="/login" className="hover:text-fg">
              Sign in
            </Link>
            <a href={REPO} className="hover:text-fg">
              Source code
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
