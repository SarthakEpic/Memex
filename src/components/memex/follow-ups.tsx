"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Loader2,
  Mail,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { apiRequest, getErrorMessage } from "@/lib/client-api"
import { cn } from "@/lib/utils"
import { FollowUpDialog } from "./follow-up-dialog"
import { SectionError } from "./section-state"
import { useMemex } from "./store"
import type { FollowUpData, FollowUpSummaryData } from "./types"

type FollowUpFilter = "open" | "done" | "dismissed"
type Bucket = "overdue" | "today" | "upcoming"

interface FollowUpResponse {
  followUps: FollowUpData[]
  summary: FollowUpSummaryData
  now: string
}

const FILTERS: Array<{ id: FollowUpFilter; label: string }> = [
  { id: "open", label: "Open" },
  { id: "done", label: "Done" },
  { id: "dismissed", label: "Dismissed" },
]

export function FollowUps() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<FollowUpFilter>("open")
  const [createOpen, setCreateOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const query = useQuery<FollowUpResponse>({
    queryKey: ["follow-ups", filter],
    queryFn: () => apiRequest<FollowUpResponse>(`/api/follow-ups?status=${filter}`),
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["follow-ups"] })
    qc.invalidateQueries({ queryKey: ["stats"] })
  }

  const patch = async (id: string, body: Record<string, unknown>, message: string) => {
    setBusyId(id)
    try {
      await apiRequest(`/api/follow-ups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      toast.success(message)
      refresh()
    } catch (error) {
      toast.error("Reminder could not be updated", { description: getErrorMessage(error) })
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (followUp: FollowUpData) => {
    if (!window.confirm(`Delete "${followUp.subject}"? This only removes the reminder.`)) return
    setBusyId(followUp.id)
    try {
      await apiRequest(`/api/follow-ups/${followUp.id}`, { method: "DELETE" })
      toast.success("Reminder deleted")
      refresh()
    } catch (error) {
      toast.error("Reminder could not be deleted", { description: getErrorMessage(error) })
    } finally {
      setBusyId(null)
    }
  }

  if (query.isError) {
    return (
      <SectionError
        title="Follow-ups could not be loaded"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    )
  }

  const summary = query.data?.summary ?? { open: 0, due: 0, overdue: 0, today: 0, upcoming: 0 }
  const followUps = query.data?.followUps ?? []
  const grouped = filter === "open" ? groupByBucket(followUps) : null

  return (
    <ScrollArea className="h-full thin-scroll">
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6 memex-fade-up">
        <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase text-muted-foreground">Commitments</p>
            <h1 className="text-2xl font-semibold tracking-tight">Follow-ups</h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Reminders to reply or nudge someone. Memex never sends them for you.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            New follow-up
          </Button>
        </header>

        <section aria-label="Follow-up summary" className="grid gap-3 sm:grid-cols-3">
          <SummaryCard
            label="Overdue"
            value={summary.overdue}
            tone="danger"
            icon={XCircle}
            description="Past their reminder day"
          />
          <SummaryCard
            label="Today"
            value={summary.today}
            tone="warning"
            icon={Clock3}
            description="Need attention now"
          />
          <SummaryCard
            label="Upcoming"
            value={summary.upcoming}
            tone="calm"
            icon={CalendarClock}
            description="Scheduled for later"
          />
        </section>

        <div className="flex items-center gap-1 rounded-md border border-border bg-muted/30 p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              onClick={() => setFilter(item.id)}
              className={cn(
                "flex-1 rounded px-2 py-1.5 text-xs font-medium transition-colors",
                filter === item.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-pressed={filter === item.id}
            >
              {item.label}
              {item.id === "open" && summary.open > 0 && (
                <span className="ml-1.5 text-[10px] tabular-nums text-muted-foreground">
                  {summary.open}
                </span>
              )}
            </button>
          ))}
        </div>

        {query.isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : followUps.length === 0 ? (
          <EmptyState filter={filter} onCreate={() => setCreateOpen(true)} />
        ) : grouped ? (
          <div className="space-y-5">
            {grouped.overdue.length > 0 && (
              <FollowUpGroup
                title="Overdue"
                followUps={grouped.overdue}
                busyId={busyId}
                onPatch={patch}
                onRemove={remove}
              />
            )}
            {grouped.today.length > 0 && (
              <FollowUpGroup
                title="Today"
                followUps={grouped.today}
                busyId={busyId}
                onPatch={patch}
                onRemove={remove}
              />
            )}
            {grouped.upcoming.length > 0 && (
              <FollowUpGroup
                title="Upcoming"
                followUps={grouped.upcoming}
                busyId={busyId}
                onPatch={patch}
                onRemove={remove}
              />
            )}
          </div>
        ) : (
          <FollowUpGroup
            title={filter === "done" ? "Completed" : "Dismissed"}
            followUps={followUps}
            busyId={busyId}
            onPatch={patch}
            onRemove={remove}
          />
        )}
      </div>

      <FollowUpDialog open={createOpen} onOpenChange={setCreateOpen} />
    </ScrollArea>
  )
}

function FollowUpGroup({
  title,
  followUps,
  busyId,
  onPatch,
  onRemove,
}: {
  title: string
  followUps: FollowUpData[]
  busyId: string | null
  onPatch: (id: string, body: Record<string, unknown>, message: string) => Promise<void>
  onRemove: (followUp: FollowUpData) => Promise<void>
}) {
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <div className="divide-y divide-border rounded-md border border-border">
        {followUps.map((followUp) => (
          <FollowUpRow
            key={followUp.id}
            followUp={followUp}
            busy={busyId === followUp.id}
            onPatch={onPatch}
            onRemove={onRemove}
          />
        ))}
      </div>
    </section>
  )
}

function FollowUpRow({
  followUp,
  busy,
  onPatch,
  onRemove,
}: {
  followUp: FollowUpData
  busy: boolean
  onPatch: (id: string, body: Record<string, unknown>, message: string) => Promise<void>
  onRemove: (followUp: FollowUpData) => Promise<void>
}) {
  const openInboxEmail = useMemex((state) => state.openInboxEmail)
  const bucket = bucketOf(followUp.dueAt)
  const isOpen = followUp.status === "open"

  return (
    <div className="flex items-start gap-3 p-3">
      <button
        onClick={() =>
          onPatch(
            followUp.id,
            { status: isOpen ? "done" : "open" },
            isOpen ? "Follow-up completed" : "Follow-up reopened"
          )
        }
        disabled={busy}
        className="mt-0.5 shrink-0 rounded-full p-0.5 text-muted-foreground transition-colors hover:text-emerald-600 disabled:opacity-50"
        aria-label={isOpen ? "Mark follow-up done" : "Reopen follow-up"}
        title={isOpen ? "Mark done" : "Reopen"}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : followUp.status === "done" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <Circle className="h-4 w-4" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "text-sm font-medium",
              followUp.status === "done" && "text-muted-foreground line-through"
            )}
          >
            {followUp.subject}
          </span>
          {isOpen && <DueBadge bucket={bucket} dueAt={followUp.dueAt} />}
          {followUp.status === "dismissed" && (
            <Badge variant="outline" className="text-[10px]">
              Dismissed
            </Badge>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          {followUp.toAddress && <span className="font-mono">{followUp.toAddress}</span>}
          {followUp.email && (
            <button
              onClick={() => openInboxEmail(followUp.email!.id)}
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <Mail className="h-3 w-3" />
              {followUp.email.fromName || followUp.email.subject}
            </button>
          )}
          {!isOpen && followUp.completedAt && (
            <span>Completed {new Date(followUp.completedAt).toLocaleDateString()}</span>
          )}
        </div>
        {followUp.note && (
          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
            {followUp.note}
          </p>
        )}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 shrink-0 p-0 text-muted-foreground"
            disabled={busy}
            aria-label="Follow-up actions"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {isOpen ? (
            <>
              <DropdownMenuItem
                onClick={() => onPatch(followUp.id, { status: "done" }, "Follow-up completed")}
              >
                <Check className="mr-2 h-3.5 w-3.5" />
                Mark done
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onPatch(followUp.id, { snoozeDays: 1 }, "Snoozed 1 day")}
              >
                <Clock3 className="mr-2 h-3.5 w-3.5" />
                Snooze 1 day
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onPatch(followUp.id, { snoozeDays: 3 }, "Snoozed 3 days")}
              >
                <Clock3 className="mr-2 h-3.5 w-3.5" />
                Snooze 3 days
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onPatch(followUp.id, { snoozeDays: 7 }, "Snoozed 1 week")}
              >
                <Clock3 className="mr-2 h-3.5 w-3.5" />
                Snooze 1 week
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  onPatch(followUp.id, { status: "dismissed" }, "Reminder dismissed")
                }
              >
                <XCircle className="mr-2 h-3.5 w-3.5" />
                Dismiss
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem
              onClick={() => onPatch(followUp.id, { status: "open" }, "Follow-up reopened")}
            >
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              Reopen
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => onRemove(followUp)}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function DueBadge({ bucket, dueAt }: { bucket: Bucket; dueAt: string }) {
  const styles: Record<Bucket, string> = {
    overdue: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
    today: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    upcoming: "border-border bg-muted text-muted-foreground",
  }
  return (
    <Badge variant="outline" className={cn("text-[10px]", styles[bucket])}>
      {formatDueLabel(dueAt)}
    </Badge>
  )
}

function SummaryCard({
  label,
  value,
  tone,
  icon: Icon,
  description,
}: {
  label: string
  value: number
  tone: "danger" | "warning" | "calm"
  icon: React.ElementType
  description: string
}) {
  const tones = {
    danger: "text-red-600 dark:text-red-400",
    warning: "text-amber-600 dark:text-amber-400",
    calm: "text-muted-foreground",
  } as const

  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium uppercase text-muted-foreground">{label}</span>
          <Icon className={cn("h-3.5 w-3.5", tones[tone])} />
        </div>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
        <p className="text-[10px] text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function EmptyState({ filter, onCreate }: { filter: FollowUpFilter; onCreate: () => void }) {
  if (filter !== "open") {
    return (
      <div className="border-t border-border py-12 text-center">
        <CalendarClock className="mx-auto h-6 w-6 text-muted-foreground/50" />
        <p className="mt-2 text-sm font-medium">Nothing here yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {filter === "done"
            ? "Completed reminders will be listed here."
            : "Dismissed reminders will be listed here."}
        </p>
      </div>
    )
  }

  return (
    <div className="border-t border-border py-12 text-center">
      <CalendarClock className="mx-auto h-6 w-6 text-muted-foreground/50" />
      <p className="mt-2 text-sm font-medium">No open follow-ups</p>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        Add a reminder for a reply you owe, or open an inbox message and choose Follow up.
      </p>
      <Button size="sm" variant="outline" className="mt-3" onClick={onCreate}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        New follow-up
      </Button>
    </div>
  )
}

function bucketOf(dueAt: string): Bucket {
  const due = startOfLocalDay(new Date(dueAt)).getTime()
  const today = startOfLocalDay(new Date()).getTime()
  if (due < today) return "overdue"
  if (due === today) return "today"
  return "upcoming"
}

function groupByBucket(followUps: FollowUpData[]) {
  const groups: Record<Bucket, FollowUpData[]> = { overdue: [], today: [], upcoming: [] }
  for (const followUp of followUps) {
    groups[bucketOf(followUp.dueAt)].push(followUp)
  }
  return groups
}

function startOfLocalDay(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  return start
}

function formatDueLabel(dueAt: string): string {
  const due = startOfLocalDay(new Date(dueAt))
  const today = startOfLocalDay(new Date())
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000)

  if (diffDays === 0) return "Due today"
  if (diffDays === 1) return "Due tomorrow"
  if (diffDays === -1) return "Overdue 1 day"
  if (diffDays < 0) return `Overdue ${Math.abs(diffDays)} days`
  if (diffDays < 7) return `Due in ${diffDays} days`
  return `Due ${due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
}
