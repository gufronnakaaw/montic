import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Poppins } from "next/font/google"

import { Intro, INTRO_SCRIPT } from "@/components/intro"
import { RevealObserver } from "@/components/reveal"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600"] })

export const metadata: Metadata = {
  title: "montic: self-hosted monitoring for Prometheus",
  description:
    "A self-hosted dashboard for Prometheus and node_exporter that runs on free tiers like Vercel and Neon. Add servers without editing prometheus.yml, and let AI assistants read your metrics over MCP.",
}

export const viewport: Viewport = {
  themeColor: "#050505",
  colorScheme: "dark",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body>
        <Intro />
        {children}
        <RevealObserver />
      </body>
    </html>
  )
}
