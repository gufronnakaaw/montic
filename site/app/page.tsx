import Image from "next/image"

import mountains from "@/public/montic-background.webp"
import overview from "@/public/screenshots/overview.png"
import servers from "@/public/screenshots/servers.png"
import scrapeTargets from "@/public/screenshots/scrape-targets.png"
import addServer from "@/public/screenshots/add-server.png"
import mcpTools from "@/public/screenshots/mcp-token-tools.png"
import { CHANGELOG, DEPLOY, DOCS, link, RELEASES, REPO, VERSION } from "@/components/links"
import { enter, reveal } from "@/components/reveal-props"
import { Brand, Code, Eyebrow, MonticMark, PrimaryLink, SecondaryLink, Shot, VercelTriangle } from "@/components/ui"

const NAV = [
  { label: "Features", href: "#features" },
  { label: "MCP", href: "#mcp" },
  { label: "Deploy", href: "#deploy" },
  { label: "Docs", href: DOCS },
]

const WHY = [
  {
    tag: "$0 / month",
    tone: "text-green",
    title: "Runs on free tiers",
    body: "Deploy to Vercel with a free Neon database. No VPS just to host a dashboard, nothing to patch or keep alive.",
  },
  {
    tag: "PromQL",
    tone: "text-blue",
    title: "Prometheus does the heavy lifting",
    body: "montic only reads your metrics. Scraping, storage and retention stay in Prometheus, where they already work.",
  },
  {
    tag: "http_sd",
    tone: "text-violet",
    title: "Edit prometheus.yml once",
    body: "Prometheus discovers the servers you add in montic. No more SSH, edit and reload for every new machine.",
  },
]

const FEATURES = [
  {
    image: servers,
    alt: "Servers page with one card per machine",
    eyebrow: "Servers",
    tone: "text-green",
    title: "Every server at a glance",
    body: "CPU, memory, disk and uptime for each machine running node_exporter, with the other exporters on the same host one click away.",
    points: ["Sort by load, filter by up or down", "Servers that stop reporting stand out in red"],
  },
  {
    image: scrapeTargets,
    alt: "Scrape targets grouped by job",
    eyebrow: "Scrape targets",
    tone: "text-yellow",
    title: "Know what Prometheus is scraping",
    body: "Every endpoint grouped by job, with up, slow and down states, the last error, scrape duration and the last 20 scrapes.",
    points: ["Each target links to the server it runs on", "Targets added in montic are marked as managed"],
    flip: true,
  },
  {
    image: addServer,
    alt: "Add server dialog",
    eyebrow: "Add a server",
    tone: "text-violet",
    title: "From install command to live check",
    body: "Enter a host, copy the node_exporter install command, and watch montic confirm the first scrape. Prometheus picks it up over http_sd.",
    points: ["Warns when a port belongs to another exporter", "No prometheus.yml edits after the first setup"],
  },
]

const DEPLOY_OPTIONS = [
  {
    icon: <VercelTriangle />,
    title: "Vercel",
    body: "Import the repo, add two variables and deploy. Free with Neon.",
    code: "DATABASE_URL=postgresql://…\nMONTIC_SECRET_KEY=…",
  },
  {
    icon: <span className="font-mono text-sm">▣</span>,
    title: "Docker",
    body: "Images for amd64 and arm64. Compose brings its own PostgreSQL.",
    code: "curl -O …/docker-compose.yml\ndocker compose up -d",
  },
  {
    icon: <span className="font-mono text-sm">❯</span>,
    title: "Your own server",
    body: "Run it with Bun behind any reverse proxy that serves HTTPS.",
    code: "bun install && bun run build\nbun run start",
  },
]

const MCP_COMMAND = `claude mcp add --transport http montic \\
  https://montic.example.com/mcp \\
  --header "Authorization: Bearer montic_mcp_…"`

function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <nav className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-5 md:px-16">
        <a href="#" aria-label="montic home">
          <Brand />
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <a key={item.label} {...link(item.href)} className="text-sm text-ink-2 transition-colors hover:text-ink">
              {item.label}
            </a>
          ))}
        </div>
        <a
          {...link(REPO)}
          className="inline-flex h-9 items-center rounded-[9px] border border-white/12 bg-white/6 px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-white/10"
        >
          ★ Star on GitHub
        </a>
      </nav>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-deep">
      <Image
        src={mountains}
        alt=""
        priority
        placeholder="blur"
        className="pointer-events-none absolute top-[-60px] left-1/2 w-[1520px] max-w-none -translate-x-1/2 select-none max-md:w-[1100px] max-md:top-0"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(5_5_5/0.7)_0%,rgb(5_5_5/0.4)_30%,rgb(5_5_5/0.9)_55%,#050505_62%)]" />
      <Header />

      <div className="relative mx-auto flex max-w-[1000px] flex-col items-center gap-6 px-5 pt-36 text-center md:pt-[150px]">
        <a
          {...enter(0)}
          {...link(RELEASES)}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-3.5 pl-2.5 font-mono text-[12.5px] whitespace-nowrap text-[#c9c9c9] transition-colors hover:bg-white/10"
        >
          <span className="size-[7px] shrink-0 rounded-full bg-green" />
          <span className="truncate">
            v{VERSION} · <span className="sm:hidden">Docker and MCP tools</span>
            <span className="hidden sm:inline">Docker images and MCP tool access</span>
          </span>
        </a>
        <h1 {...enter(80)} className="text-[44px] leading-[1.06] font-semibold tracking-[-0.035em] text-ink md:text-[68px]">
          Watch your servers.
          <br />
          Skip the extra server.
        </h1>
        <p {...enter(160)} className="max-w-[680px] text-[17px] leading-[1.55] text-ink-2 md:text-lg">
          montic is a self-hosted dashboard for Prometheus and node_exporter that runs on free tiers like Vercel and Neon.
          Add servers without editing prometheus.yml, and let AI assistants read your metrics over MCP.
        </p>
        <div {...enter(240)} className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <PrimaryLink {...link(DEPLOY)}>
            <VercelTriangle /> Deploy to Vercel
          </PrimaryLink>
          <SecondaryLink {...link(`${REPO}#deployment`)}>
            <span className="font-mono text-ink-4">$</span>
            <span className="font-mono text-sm font-normal text-[#d4d4d4]">docker compose up -d</span>
          </SecondaryLink>
        </div>
        <p {...enter(320)} className="text-[13px] text-ink-4">Free and open source · MIT licensed</p>
      </div>

      <div {...enter(420, "rise")} className="relative mx-auto mt-16 max-w-[1200px] px-5 md:mt-[90px]">
        <Shot className="shadow-[0_40px_100px_-20px_rgb(0_0_0/0.8)]">
          <Image src={overview} alt="montic Overview dashboard" priority placeholder="blur" className="w-full" />
        </Shot>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-b from-canvas/0 to-canvas" />
      </div>
    </section>
  )
}

function Why() {
  return (
    <section className="mx-auto max-w-[1440px] px-5 pt-20 pb-24 md:px-[120px] md:pt-24 md:pb-30">
      <div {...reveal()} className="max-w-[760px] space-y-4">
        <Eyebrow>Why montic</Eyebrow>
        <h2 className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] md:text-[44px]">
          A dashboard for a few servers and a zero-dollar budget.
        </h2>
        <p className="max-w-[720px] text-[17px] leading-[1.55] text-ink-2 md:text-lg">
          The usual monitoring UIs need a server of their own, often costing more than the machines they watch. montic runs
          where your side projects already live.
        </p>
      </div>
      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {WHY.map((card, i) => (
          <div key={card.title} {...reveal(i * 90)} className="space-y-3.5 rounded-2xl border border-white/8 bg-card px-7 pt-7 pb-8">
            <p className={`font-mono text-sm ${card.tone}`}>{card.tag}</p>
            <h3 className="text-[21px] font-medium tracking-[-0.01em]">{card.title}</h3>
            <p className="text-[15px] leading-[1.55] text-ink-3">{card.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-[1440px] scroll-mt-8 space-y-24 px-5 pt-6 pb-24 md:space-y-28 md:px-[120px] md:pt-14 md:pb-30">
      {FEATURES.map((f) => (
        <div
          key={f.title}
          className={`grid items-center gap-10 md:gap-[72px] ${f.flip ? "md:grid-cols-[1fr_412px]" : "md:grid-cols-[412px_1fr]"}`}
        >
          <div {...reveal()} className={`space-y-4 ${f.flip ? "md:order-2" : ""}`}>
            <Eyebrow className={f.tone}>{f.eyebrow}</Eyebrow>
            <h3 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] md:text-[34px]">{f.title}</h3>
            <p className="text-base leading-[1.6] text-ink-2">{f.body}</p>
            <ul className="space-y-1 text-[15px] leading-[1.9] text-[#c9c9c9]">
              {f.points.map((p) => (
                <li key={p}>→&nbsp;&nbsp;{p}</li>
              ))}
            </ul>
          </div>
          <Shot {...reveal(120)} className={f.flip ? "md:order-1" : ""}>
            <Image src={f.image} alt={f.alt} placeholder="blur" sizes="(min-width: 768px) 720px, 100vw" className="w-full" />
          </Shot>
        </div>
      ))}
    </section>
  )
}

function Mcp() {
  return (
    <section id="mcp" className="mx-auto max-w-[1440px] scroll-mt-8 px-5 pt-6 pb-24 md:px-[120px] md:pb-30">
      <div {...reveal()} className="grid overflow-hidden rounded-3xl border border-white/8 bg-[linear-gradient(135deg,#14121c,#0e0e0e)] md:grid-cols-[470px_1fr] md:gap-14">
        <div className="space-y-[18px] px-6 pt-10 pb-10 md:pt-16 md:pb-16 md:pl-16">
          <Eyebrow className="text-violet">MCP server</Eyebrow>
          <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.03em] md:text-[38px]">
            Ask your AI assistant how your servers are doing.
          </h2>
          <p className="text-base leading-[1.6] text-ink-2">
            montic speaks the Model Context Protocol. Connect Claude Code, Cursor or VS Code, and tick exactly which tools each
            token may call, from read-only PromQL to adding targets.
          </p>
          <Code>{MCP_COMMAND}</Code>
          <p className="inline-flex rounded-xl border border-violet/20 bg-violet/12 px-3.5 py-2.5 text-sm text-[#d8ccfd]">
            “Which server is running out of disk?”
          </p>
        </div>
        <div className="relative min-h-[320px] overflow-hidden border-white/12 md:mt-16 md:rounded-tl-[14px] md:border-t md:border-l">
          <Image
            src={mcpTools}
            alt="Picking the tools an MCP token may call"
            placeholder="blur"
            sizes="(min-width: 768px) 1120px, 200vw"
            className="absolute top-[-30px] left-[-260px] w-[1120px] max-w-none max-md:left-[-300px]"
          />
        </div>
      </div>
    </section>
  )
}

function Deploy() {
  return (
    <section id="deploy" className="mx-auto max-w-[1440px] scroll-mt-8 px-5 pt-6 pb-24 md:px-[120px] md:pb-30">
      <div {...reveal()} className="space-y-4 text-center">
        <Eyebrow>Deploy</Eyebrow>
        <h2 className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] md:text-[44px]">Up and running in a few minutes.</h2>
        <p className="text-[17px] text-ink-2 md:text-lg">Bring a PostgreSQL database and a Prometheus. Migrations run on start.</p>
      </div>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {DEPLOY_OPTIONS.map((o, i) => (
          <div key={o.title} {...reveal(i * 90)} className="space-y-3.5 rounded-2xl border border-white/8 bg-card p-7">
            <h3 className="flex items-center gap-2.5 text-xl font-medium">
              {o.icon}
              {o.title}
            </h3>
            <p className="text-[15px] leading-[1.55] text-ink-3">{o.body}</p>
            <Code>{o.code}</Code>
          </div>
        ))}
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="border-t border-white/6">
      <div {...reveal()} className="mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-5 pt-18 pb-30 text-center md:px-[120px]">
        <MonticMark className="h-14 w-14 text-ink" />
        <h2 className="text-[34px] leading-[1.1] font-semibold tracking-[-0.03em] md:text-5xl">Start watching your servers today.</h2>
        <p className="text-lg text-ink-2">Free, open source and yours to host.</p>
        <div className="flex flex-wrap justify-center gap-3 pt-3">
          <PrimaryLink {...link(DEPLOY)}>
            <VercelTriangle /> Deploy to Vercel
          </PrimaryLink>
          <SecondaryLink {...link(REPO)}>★ Star on GitHub</SecondaryLink>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-white/6">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-7 text-[13px] sm:flex-row sm:items-center sm:justify-between md:px-[120px]">
        <p className="text-ink-4">© 2026 montic · MIT License</p>
        <div className="flex gap-6 text-ink-3">
          <a {...link(REPO)} className="hover:text-ink">GitHub</a>
          <a {...link(DOCS)} className="hover:text-ink">Docs</a>
          <a {...link(CHANGELOG)} className="hover:text-ink">Changelog</a>
          <a {...link(RELEASES)} className="hover:text-ink">Releases</a>
        </div>
      </div>
    </footer>
  )
}

export default function Page() {
  return (
    <main>
      <Hero />
      <Why />
      <Features />
      <Mcp />
      <Deploy />
      <FinalCta />
      <Footer />
    </main>
  )
}
