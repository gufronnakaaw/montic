import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Poppins } from "next/font/google"
import { NuqsAdapter } from "nuqs/adapters/next/app"

import { Providers } from "@/components/montic/providers"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { SIDEBAR_INIT_SCRIPT } from "@/components/montic/shell"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600"] })

export const metadata: Metadata = {
  title: { default: "montic", template: "%s · montic" },
  description: "Personal monitoring for Prometheus and node_exporter.",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e0e0e",
  colorScheme: "dark",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${geistMono.variable} ${poppins.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_INIT_SCRIPT }} />
      </head>
      <body className="h-full overflow-hidden overscroll-none">
        <TooltipProvider delayDuration={200}>
          <NuqsAdapter>
            <Providers>
              {children}
              <Toaster position="bottom-right" offset={44} mobileOffset={{ bottom: 44 }} />
            </Providers>
          </NuqsAdapter>
        </TooltipProvider>
      </body>
    </html>
  )
}
