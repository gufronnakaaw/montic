"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import { PrimaryButton } from "@/components/montic/topbar"
import { useAddDialog } from "@/hooks/use-add-dialog"
import { addServerSearchParams } from "@/lib/search-params"
import { AddServerDialog } from "./add-server-dialog"

function AddServerTrigger({ onClick }: { onClick?: () => void }) {
  return (
    <PrimaryButton icon={Plus} iconOnlyBelow="sm" onClick={onClick}>
      Add server
    </PrimaryButton>
  )
}

function AddServerFromUrl() {
  const [open, setOpen] = useAddDialog(addServerSearchParams, "server")
  return (
    <>
      <AddServerTrigger onClick={() => setOpen(true)} />
      <AddServerDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AddServerButton() {
  return (
    <React.Suspense fallback={<AddServerTrigger />}>
      <AddServerFromUrl />
    </React.Suspense>
  )
}
