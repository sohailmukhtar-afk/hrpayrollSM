"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  CalendarDays,
  FileWarning,
  FileText,
  Plane,
  SlidersHorizontal,
  Wallet,
  Banknote,
  PiggyBank,
  HandCoins,
  BarChart3,
  Building2,
  ShieldCheck,
  Settings,
  Menu,
  X,
  Bell,
  ChevronDown,
  LogOut,
  RefreshCcw,
} from "lucide-react";
import type { NavSection } from "@/lib/nav";
import { logoutAction, selectCompanyAction } from "@/actions/auth-actions";
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { initials, cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  CalendarClock,
  CalendarDays,
  FileWarning,
  FileText,
  Plane,
  SlidersHorizontal,
  Wallet,
  Banknote,
  PiggyBank,
  HandCoins,
  BarChart3,
  Building2,
  ShieldCheck,
  Settings,
};

// Bottom nav (mobile) always shows these 4 + "More"
const MOBILE_PRIMARY = ["/dashboard", "/hr/employees", "/hr/leave", "/payroll/run"];

export function AppShell({
  nav,
  userName,
  userEmail,
  companyName,
  memberships,
  activeCompanyId,
  unreadNotifications,
  children,
}: {
  nav: NavSection[];
  userName: string;
  userEmail: string;
  companyName: string | null;
  memberships: { companyId: number; companyName: string; role: string }[];
  activeCompanyId: number | null;
  unreadNotifications: number;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const pathname = usePathname();

  const allItems = nav.flatMap((s) => s.items);

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <SidebarInner nav={nav} pathname={pathname} companyName={companyName} />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="text-sm font-semibold">Menu</span>
              <button onClick={() => setDrawerOpen(false)} className="rounded-md p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div onClick={() => setDrawerOpen(false)}>
              <SidebarInner nav={nav} pathname={pathname} companyName={companyName} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              className="rounded-md p-1.5 hover:bg-slate-100 lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {memberships.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <span className="max-w-[140px] truncate sm:max-w-[220px]">{companyName ?? "Select company"}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Switch company</DropdownMenuLabel>
                  {memberships.map((m) => (
                    <form key={m.companyId} action={selectCompanyAction.bind(null, m.companyId)}>
                      <button type="submit" className="w-full">
                        <DropdownMenuItem className={cn(m.companyId === activeCompanyId && "bg-slate-100 font-medium")}>
                          {m.companyName}
                        </DropdownMenuItem>
                      </button>
                    </form>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span className="hidden text-sm font-medium text-slate-700 sm:inline">{companyName}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link href="/notifications" className="relative rounded-md p-2 hover:bg-slate-100" aria-label="Notifications">
              <Bell className="h-5 w-5 text-slate-500" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-md p-1 hover:bg-slate-100">
                <Avatar>
                  <AvatarFallback>{initials(userName)}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <div className="max-w-[180px]">
                    <p className="truncate font-medium text-slate-700">{userName}</p>
                    <p className="truncate text-xs font-normal text-slate-400">{userEmail}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {memberships.length > 1 && (
                  <Link href="/select-company">
                    <DropdownMenuItem>
                      <RefreshCcw className="mr-2 h-4 w-4" /> Switch company
                    </DropdownMenuItem>
                  </Link>
                )}
                <form action={logoutAction}>
                  <button type="submit" className="w-full">
                    <DropdownMenuItem>
                      <LogOut className="mr-2 h-4 w-4" /> Sign out
                    </DropdownMenuItem>
                  </button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 px-4 pb-20 pt-5 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-stretch border-t border-slate-200 bg-white lg:hidden">
        {allItems
          .filter((i) => MOBILE_PRIMARY.includes(i.href))
          .slice(0, 4)
          .map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  active ? "text-slate-900" : "text-slate-400"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label.split(" ")[0]}
              </Link>
            );
          })}
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-400"
        >
          <Menu className="h-5 w-5" />
          More
        </button>
      </nav>
    </div>
  );
}

function SidebarInner({
  nav,
  pathname,
  companyName,
}: {
  nav: NavSection[];
  pathname: string;
  companyName: string | null;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-slate-100 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
          <Building2 className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">{companyName ?? "HR & Payroll"}</p>
          <p className="text-[11px] leading-tight text-slate-400">Suite</p>
        </div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {nav.map((section, idx) => (
          <div key={idx}>
            {section.label && (
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = ICONS[item.icon] ?? LayoutDashboard;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
