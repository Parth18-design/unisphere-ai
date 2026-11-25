import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderLock,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  ShieldCheck,
  UserCircle,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABELS, useAuth, type AppRole } from "@/lib/auth";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: AppRole[];
}

const ALL_ROLES: AppRole[] = ["admin", "student", "faculty", "hod", "dean", "hr", "accounts"];

const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL_ROLES },
  { to: "/students", label: "Students", icon: GraduationCap, roles: ["admin", "faculty", "hod", "dean", "accounts"] },
  { to: "/faculty", label: "Faculty", icon: Users, roles: ["admin", "faculty", "hod", "dean", "hr", "student"] },
  { to: "/departments", label: "Departments", icon: Building2, roles: ALL_ROLES },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ["admin", "student", "faculty", "hod", "dean"] },
  { to: "/assignments", label: "Assignments", icon: BookOpen, roles: ["admin", "student", "faculty", "hod", "dean"] },
  { to: "/exams", label: "Exams & Results", icon: FileSpreadsheet, roles: ["admin", "student", "faculty", "hod", "dean"] },
  { to: "/fees", label: "Fees & Receipts", icon: CreditCard, roles: ["admin", "student", "accounts", "dean"] },
  { to: "/hr-payroll", label: "HR & Payroll", icon: Wallet, roles: ["admin", "hr"] },
  { to: "/requests", label: "Complaints & Leave", icon: MessageSquareWarning, roles: ALL_ROLES },
  { to: "/announcements", label: "Announcements", icon: Bell, roles: ALL_ROLES },
  { to: "/documents", label: "Documents", icon: FolderLock, roles: ALL_ROLES },
  { to: "/analytics", label: "ML & Analytics", icon: BarChart3, roles: ["admin", "student", "faculty", "hod", "dean"] },
  { to: "/users", label: "User Access", icon: ShieldCheck, roles: ["admin"] },
];

export function AppShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { profile, primaryRole, hasAnyRole, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => hasAnyRole(item.roles));

  const { data: recentAnnouncements = [] } = useQuery({
    queryKey: ["header-announcements"],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("id, title, category, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  async function handleLogout() {
    await signOut();
    await navigate({ to: "/login", replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <GraduationCap className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold tracking-tight">UniSphere AI</p>
          <p className="truncate text-xs text-sidebar-foreground/65">University ERP & ML</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-4">
        <div className="rounded-lg bg-sidebar-accent/70 p-3">
          <p className="text-xs font-medium text-sidebar-foreground/70">Signed in as</p>
          <p className="mt-0.5 truncate text-sm font-semibold">{profile?.full_name || "University User"}</p>
          <Badge variant="secondary" className="mt-2 text-xs">
            {ROLE_LABELS[primaryRole]}
          </Badge>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0 shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="flex-1 bg-foreground/40"
            onClick={() => setMobileOpen(false)}
          >
            <span className="sr-only">Close menu</span>
          </button>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-card px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-muted-foreground sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Notifications" className="relative">
                  <Bell className="size-4" />
                  {recentAnnouncements.length > 0 && (
                    <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold">Recent Announcements</p>
                  <Link to="/announcements" className="text-xs font-medium text-primary hover:underline">
                    View all
                  </Link>
                </div>
                {recentAnnouncements.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">No announcements yet.</p>
                ) : (
                  <div className="space-y-2">
                    {recentAnnouncements.map((a) => (
                      <div key={a.id} className="rounded-md border bg-muted/40 p-2.5">
                        <p className="text-xs font-medium text-foreground">{a.title}</p>
                        <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">{a.category.replace("_", " ")}</p>
                      </div>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="gap-2">
                  <UserCircle className="size-4" />
                  <span className="hidden max-w-32 truncate sm:inline">{profile?.full_name || "Account"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-sm font-medium">{profile?.full_name || "User"}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">{profile?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="flex items-center gap-2">
                    <FileText className="size-4" />
                    Profile & Password
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                  <LogOut className="mr-2 size-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}