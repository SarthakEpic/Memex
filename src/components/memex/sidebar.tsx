"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  GitBranch,
  Mail,
  Settings,
  Brain,
  ScrollText,
  Command,
  Search,
  BarChart3,
  Inbox,
  CalendarClock,
  Shield,
  Send,
  ChevronDown,
  ChevronRight,
  LogOut,
  UserCircle,
  MoreHorizontal,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { apiRequest, getErrorMessage } from "@/lib/client-api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useMemex } from "./store"
import { ThemeToggle } from "./theme-toggle"
import { useDevice } from "@/hooks/use-device"
import type { Section, StatsData } from "./types"

// Top-level nav (non-email sections)
const TOP_NAV: { id: Section; label: string; icon: React.ElementType; desc: string }[] = [
  { id: "dashboard", label: "Home", icon: LayoutDashboard, desc: "Workspace overview" },
  { id: "chat", label: "Chat", icon: MessageSquare, desc: "Source-backed assistant" },
  { id: "notes", label: "Notes", icon: FileText, desc: "Knowledge base" },
  { id: "decisions", label: "Decisions", icon: Brain, desc: "Recorded rationale" },
  { id: "timeline", label: "Timeline", icon: ScrollText, desc: "Activity history" },
  { id: "analytics", label: "Analytics", icon: BarChart3, desc: "Usage insights" },
]

// Email sub-sections (under "Email" parent)
const EMAIL_NAV: { id: Section; label: string; icon: React.ElementType; desc: string }[] = [
  { id: "inbox", label: "Smart Inbox", icon: Inbox, desc: "AI email management" },
  { id: "follow-ups", label: "Follow-ups", icon: CalendarClock, desc: "Replies you owe" },
  { id: "email", label: "Sent", icon: Send, desc: "Sent emails & digests" },
]

export function Sidebar() {
  const router = useRouter()
  const section = useMemex((s) => s.section)
  const setSection = useMemex((s) => s.setSection)
  const openEmail = useMemex((s) => s.openEmailComposer)
  const openCommandPalette = useMemex((s) => s.openCommandPalette)
  const [emailExpanded, setEmailExpanded] = useState(true)
  const { isMobile } = useDevice()

  const { data: stats } = useQuery<StatsData>({
    queryKey: ["stats"],
    queryFn: () => apiRequest("/api/stats"),
  })

  const { data: auth } = useQuery<{ user: { name: string; email: string } | null }>({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const r = await fetch("/api/auth/me")
      if (!r.ok) return { user: null }
      return r.json()
    },
  })

  const emailBadge = stats?.counts?.unreadInbox ?? 0

  const logout = async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" })
      router.push("/login")
      router.refresh()
    } catch (error) {
      toast.error("Could not sign out", { description: getErrorMessage(error) })
    }
  }

  return (
    <aside className={`${isMobile ? "hidden" : "flex"} w-60 shrink-0 flex-col border-r border-border bg-sidebar/50 backdrop-blur-sm`}>
      {/* Brand */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
            <span className="text-sm tracking-tighter">M</span>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-primary border border-background" />
            </span>
          </div>
          <div className="leading-tight flex-1">
            <div className="font-semibold text-sm tracking-tight">Memex</div>
            <div className="text-[10px] text-muted-foreground">
              citation-first retrieval
            </div>
          </div>
          <ThemeToggle />
        </div>
      </div>

      {/* Search trigger */}
      <div className="p-2 border-b border-border">
        <button
          onClick={() => openCommandPalette()}
          className="w-full flex items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:border-border/80 transition-colors group"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">Search…</span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-background px-1 py-0.5 text-[9px] font-mono font-medium">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto thin-scroll p-2 space-y-0.5">
        {/* Top-level sections */}
        {TOP_NAV.map((item) => {
          const Icon = item.icon
          const active = section === item.id
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={cn(
                "w-full group flex items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 mt-0.5 shrink-0",
                  active ? "text-primary" : "group-hover:text-foreground"
                )}
              />
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium">{item.label}</span>
                <div className="text-[10px] text-muted-foreground truncate">
                  {item.desc}
                </div>
              </div>
            </button>
          )
        })}

        {/* Email section — collapsible parent */}
        <div className="pt-1">
          <button
            onClick={() => setEmailExpanded(!emailExpanded)}
            className="w-full flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          >
            {emailExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            )}
            <Mail className="h-4 w-4 shrink-0" />
            <span className="text-sm font-medium">Email</span>
            {emailBadge > 0 && (
              <Badge variant="secondary" className="text-[9px] h-4 px-1 ml-auto">
                {emailBadge}
              </Badge>
            )}
          </button>

          {emailExpanded && (
            <div className="ml-4 mt-0.5 space-y-0.5 border-l border-border pl-2">
              {EMAIL_NAV.map((item) => {
                const Icon = item.icon
                const active = section === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setSection(item.id)}
                    className={cn(
                      "w-full group flex items-start gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 mt-0.5 shrink-0",
                        active ? "text-primary" : "group-hover:text-foreground"
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium">{item.label}</span>
                      <div className="text-[9px] text-muted-foreground truncate">
                        {item.desc}
                      </div>
                    </div>
                    {item.id === "follow-ups" && (stats?.counts.followUpsDue ?? 0) > 0 && (
                      <Badge variant="secondary" className="ml-auto h-4 px-1 text-[9px]">
                        {stats?.counts.followUpsDue}
                      </Badge>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Settings */}
        <button
          onClick={() => setSection("settings")}
          className={cn(
            "w-full group flex items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
            section === "settings"
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          )}
        >
          <Settings
            className={cn(
              "h-4 w-4 mt-0.5 shrink-0",
              section === "settings" ? "text-primary" : "group-hover:text-foreground"
            )}
          />
          <div className="flex-1 min-w-0">
            <span className="text-sm font-medium">Settings</span>
            <div className="text-[10px] text-muted-foreground truncate">
              Profile & security
            </div>
          </div>
        </button>
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-border space-y-2">
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-2">
          <UserCircle className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">
              {auth?.user?.name || "Memex user"}
            </div>
            <div className="truncate text-[10px] text-muted-foreground">
              {auth?.user?.email || "Private workspace"}
            </div>
          </div>
          <button
            onClick={logout}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
        <Button
          variant="default"
          size="sm"
          className="w-full"
          onClick={() => openEmail({ sourceType: "manual" as const })}
        >
          <Mail className="h-3.5 w-3.5 mr-1.5" />
          Compose email
        </Button>
        <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
          {stats ? (
            <span>
              {stats.counts.notes} notes · {stats.corpus.chunkCount} chunks ·{" "}
              {stats.counts.decisions} decisions
            </span>
          ) : (
            <span>Loading…</span>
          )}
          <div className="flex items-center gap-1 shrink-0">
            <span title="Email credentials encrypted at rest">
              <Shield className="h-3 w-3 text-emerald-500" />
            </span>
            <button
              onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "?" }))}
              className="inline-flex items-center justify-center h-5 w-5 rounded border border-border bg-muted hover:bg-accent transition-colors font-mono font-medium"
              title="Keyboard shortcuts (?)"
            >
              ?
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

// Mobile bottom nav — only shown on actual mobile devices (not desktop resized small)
export function MobileNav() {
  const section = useMemex((s) => s.section)
  const setSection = useMemex((s) => s.setSection)
  const { isMobile } = useDevice()

  // Don't render anything on desktop/tablet — they use the sidebar
  if (!isMobile) return null

  const MOBILE_NAV = [
    { id: "dashboard" as Section, icon: LayoutDashboard, label: "Home" },
    { id: "chat" as Section, icon: MessageSquare, label: "Chat" },
    { id: "notes" as Section, icon: FileText, label: "Notes" },
    { id: "inbox" as Section, icon: Inbox, label: "Email" },
  ]

  const MORE_NAV = [
    { id: "decisions" as Section, icon: Brain, label: "Decisions" },
    { id: "timeline" as Section, icon: ScrollText, label: "Timeline" },
    { id: "analytics" as Section, icon: BarChart3, label: "Analytics" },
    { id: "follow-ups" as Section, icon: CalendarClock, label: "Follow-ups" },
    { id: "email" as Section, icon: Send, label: "Sent" },
    { id: "settings" as Section, icon: Settings, label: "Settings" },
  ]
  const moreActive = MORE_NAV.some((item) => item.id === section)

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur-lg safe-area-pb">
      <div className="flex items-center justify-around px-1 py-1.5">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon
          const active = section === item.id
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={cn(
                "flex flex-col items-center gap-0.5 px-2 py-1 rounded-md transition-colors min-w-[56px]",
                active
                  ? "text-primary"
                  : "text-muted-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", active && "fill-primary/10")} />
              <span className="text-[9px] font-medium">{item.label}</span>
            </button>
          )
        })}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex min-w-[56px] flex-col items-center gap-0.5 rounded-md px-2 py-1 transition-colors",
                moreActive ? "text-primary" : "text-muted-foreground"
              )}
              aria-label="More sections"
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[9px] font-medium">More</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="mb-2 w-44">
            {MORE_NAV.map((item) => {
              const Icon = item.icon
              return (
                <DropdownMenuItem
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className="cursor-pointer"
                >
                  <Icon className="mr-2 h-4 w-4" />
                  {item.label}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
