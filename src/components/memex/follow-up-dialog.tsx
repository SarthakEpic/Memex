"use client"

import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { CalendarClock, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { apiRequest, getErrorMessage } from "@/lib/client-api"

export interface FollowUpSeed {
  inboxEmailId?: string
  subject?: string
  toAddress?: string
  note?: string
  dueAt?: string
}

export function defaultDueDateValue(days = 3): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateInputValue(date)
}

export function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export function FollowUpDialog({
  open,
  onOpenChange,
  seed,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  seed?: FollowUpSeed
}) {
  const qc = useQueryClient()
  const [subject, setSubject] = useState("")
  const [toAddress, setToAddress] = useState("")
  const [note, setNote] = useState("")
  const [dueAt, setDueAt] = useState(defaultDueDateValue())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setSubject(seed?.subject ?? "")
    setToAddress(seed?.toAddress ?? "")
    setNote(seed?.note ?? "")
    setDueAt(seed?.dueAt ?? defaultDueDateValue())
  }, [open, seed?.inboxEmailId, seed?.subject, seed?.toAddress, seed?.note, seed?.dueAt])

  const submit = async () => {
    if (!subject.trim()) {
      toast.error("Add a short subject for the reminder")
      return
    }
    setSaving(true)
    try {
      await apiRequest("/api/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          toAddress,
          note,
          dueAt,
          inboxEmailId: seed?.inboxEmailId || undefined,
        }),
      })
      toast.success("Follow-up reminder created", {
        description: "It will appear on your dashboard when it is due.",
      })
      qc.invalidateQueries({ queryKey: ["follow-ups"] })
      qc.invalidateQueries({ queryKey: ["stats"] })
      onOpenChange(false)
    } catch (error) {
      toast.error("Reminder could not be created", { description: getErrorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" />
            New follow-up
          </DialogTitle>
          <DialogDescription>
            Track a reply you owe or a nudge you want to send. Nothing is emailed automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="follow-up-subject">What needs following up?</Label>
            <Input
              id="follow-up-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Reply to Sam about the contract"
              maxLength={200}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="follow-up-person">Who (optional)</Label>
              <Input
                id="follow-up-person"
                value={toAddress}
                onChange={(event) => setToAddress(event.target.value)}
                placeholder="sam@example.com"
                maxLength={320}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="follow-up-due">Remind me on</Label>
              <Input
                id="follow-up-due"
                type="date"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="follow-up-note">Note (optional)</Label>
            <Textarea
              id="follow-up-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Waiting on the revised numbers before replying."
              rows={3}
              maxLength={2000}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Create reminder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
