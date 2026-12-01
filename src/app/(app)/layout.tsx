import { Suspense } from "react"

import { Sidebar } from "@/components/montic/sidebar"
import { ShellProvider } from "@/components/montic/shell"
import { StatusBar } from "@/components/montic/status-bar"
import { DataSourceDialogs } from "@/components/data-sources/data-source-dialogs"
import { DataSourceLinkSync } from "@/components/data-sources/link-sync"

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ShellProvider>
      <div className="flex h-dvh overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain">{children}</main>
          <StatusBar />
        </div>
      </div>
      <Suspense fallback={null}>
        <DataSourceDialogs />
        <DataSourceLinkSync />
      </Suspense>
    </ShellProvider>
  )
}
