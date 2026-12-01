"use client"

import * as React from "react"
import { ProgressProvider } from "@bprogress/next/app"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <ProgressProvider height="2px" color="#ededed" options={{ showSpinner: false }} shallowRouting>
        {children}
      </ProgressProvider>
    </QueryClientProvider>
  )
}
