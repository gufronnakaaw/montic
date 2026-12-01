"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import { PrimaryButton } from "@/components/montic/topbar"
import { useAddDialog } from "@/hooks/use-add-dialog"
import { addTargetSearchParams } from "@/lib/search-params"
import { AddTargetDialog } from "./add-target-dialog"

function AddTargetTrigger({ onClick }: { onClick?: () => void }) {
  return (
    <PrimaryButton icon={Plus} iconOnlyBelow="sm" onClick={onClick}>
      Add target
    </PrimaryButton>
  )
}

function AddTargetFromUrl() {
  const [open, setOpen] = useAddDialog(addTargetSearchParams, "target")
  return (
    <>
      <AddTargetTrigger onClick={() => setOpen(true)} />
      <AddTargetDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AddTargetButton() {
  return (
    <React.Suspense fallback={<AddTargetTrigger />}>
      <AddTargetFromUrl />
    </React.Suspense>
  )
}
