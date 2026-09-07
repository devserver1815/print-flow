import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { departmentName, initials } from "@/lib/production";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { trpc } from "@/lib/trpc";
import { Archive, BarChart3, Building2, CalendarDays, ClipboardPlus, Columns3, Gauge, LayoutDashboard, ListChecks, LogOut, Menu, Settings2, UserPlus, UsersRound } from "lucide-react";
import { useMemo } from "react";
import { useLocation } from "wouter";

type ShellProps = { children: React.ReactNode };

export default function ProductionShell({ children }: ShellProps) {
  const { loading, user } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#f2eddf] px-6 py-8"><div className="h-4 w-28 animate-pulse bg-stone-300" /><div className="mt-24 h-48 max-w-3xl animate-pulse bg-stone-200/70" /></div>;
  }
  if (!user) {
    return (
      <main className="editorial-paper flex min-h-screen items-center justify-center px-6">
        <section className="max-w-xl border-t border-stone-900 pt-6 text-center">
          <p className="eyebrow text-stone-500">PRINT PRODUCTION CONTROL</p>
          <h1 className="mt-6 font-heading text-5xl leading-[.84] tracking-[-0.065em] text-stone-950 sm:text-6xl">PrintFlow</h1>
          <Button onClick={() => startLogin()} className="mt-8 rounded-none bg-stone-950 px-7 text-xs tracking-[.17em] text-[#f7f2e8] hover:bg-stone-800">SIGN IN TO THE STUDIO</Button>
        </section>
      </main>
    );
  }

  return (
    <SidebarProvider defaultOpen>
      <ProductionNavigation />
      <SidebarInset className="min-h-screen bg-[#f2eddf]">
        <div className="flex min-h-screen flex-col">
          <header className="flex h-12 items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="rounded-none border border-stone-300 bg-transparent text-stone-800 hover:bg-stone-200" />
              <span className="eyebrow hidden text-[9px] text-stone-500 sm:inline">PRODUCTION WORKSPACE</span>
            </div>
            <p className="hidden font-display text-sm italic text-stone-700 sm:block">Every detail, in motion.</p>
          </header>
          <main className="main-workspace flex-1 px-3 py-3 sm:px-4 lg:px-6 lg:py-4">{children}</main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function ProductionNavigation() {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const isMobile = useIsMobile();
  const { data: workflow = [] } = trpc.settings.departments.useQuery();

  const menu = useMemo(() => {
    const role = user?.role;
    const boardItems = workflow.map(department => ({ label: `${department.name} Board`, path: `/board/${department.code}`, icon: Columns3, iconKey: department.iconKey }));
    return [
      { label: "Overview", path: "/", icon: LayoutDashboard },
      ...(role === "admin" ? [{ label: "Production map", path: "/production-map", icon: Gauge }] : []),
      ...(role === "admin" ? [{ label: "New order", path: "/orders/new", icon: ClipboardPlus }] : []),
      ...(role === "admin" ? [{ label: "Customers", path: "/customers", icon: Building2 }, { label: "Add customer", path: "/customers/new", icon: UserPlus }] : []),
      ...(role === "admin" ? [{ label: "Due orders", path: "/due", icon: CalendarDays }] : []),
      ...boardItems,
      { label: "Completed orders", path: "/completed-orders", icon: Archive },
      { label: "All orders", path: "/all-orders", icon: ListChecks },
      ...(role === "admin" ? [{ label: "Reports", path: "/reports", icon: BarChart3 }] : []),
      ...(role === "admin" ? [{ label: "Team roles", path: "/team", icon: UsersRound }] : []),
      ...(role === "admin" ? [{ label: "Settings", path: "/settings", icon: Settings2 }] : []),
    ];
  }, [user?.role, workflow]);

  return (
    <Sidebar collapsible="icon" className="border-r border-stone-900/75 bg-[#ebe4d5] text-stone-900">
      <SidebarHeader className="h-20 justify-center px-4">
        <button onClick={() => setLocation("/")} className="group flex items-center gap-2 text-left" aria-label="Go to PrintFlow overview">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-900 font-display text-base italic">P</span>
          <span className="group-data-[collapsible=icon]:hidden">
            <span className="block font-display text-2xl leading-none tracking-[-0.06em]">PrintFlow</span>
            <span className="mt-1 block font-sans text-[7px] font-semibold tracking-[.2em] text-stone-500">PRODUCTION OFFICE</span>
          </span>
        </button>
      </SidebarHeader>
      <SidebarContent className="px-3 py-4">
        <p className="eyebrow mb-3 px-2 text-[8px] text-stone-500 group-data-[collapsible=icon]:hidden">WORKFLOW</p>
        <SidebarMenu className="gap-1">
          {menu.map(item => (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                isActive={location === item.path}
                tooltip={item.label}
                onClick={() => setLocation(item.path)}
                className="h-8 rounded-none px-2.5 text-[10px] font-semibold tracking-[.06em] hover:bg-stone-900 hover:text-[#f7f2e8] data-[active=true]:bg-stone-900 data-[active=true]:text-[#f7f2e8]"
              >
                {"iconKey" in item ? <DepartmentIcon iconKey={item.iconKey} className="h-3.5 w-3.5" /> : <item.icon className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-3 px-1 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-stone-900 group-data-[collapsible=icon]:justify-center">
              <Avatar className="h-8 w-8 rounded-none border border-stone-900 bg-[#f7f2e8] text-stone-950">
                <AvatarFallback className="rounded-none bg-transparent font-display text-sm">{initials(user?.name)}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-xs font-semibold">{user?.name || "Team member"}</span>
                <span className="mt-1 block text-[8px] font-semibold uppercase tracking-[.16em] text-stone-500">{user?.role?.replace("_", " ")}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="rounded-none border-stone-300 bg-[#f7f2e8] text-stone-900" align="end">
            <DropdownMenuLabel className="text-xs">{user?.name || "PrintFlow member"}</DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-stone-300" />
            <DropdownMenuItem onClick={logout} className="cursor-pointer rounded-none text-xs focus:bg-stone-900 focus:text-[#f7f2e8]"><LogOut className="mr-2 h-3.5 w-3.5" />Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
      {isMobile ? <div className="sr-only"><Menu /><Archive /></div> : null}
    </Sidebar>
  );
}
