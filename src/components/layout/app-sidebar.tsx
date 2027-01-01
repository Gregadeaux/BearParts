"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, ExternalLink, FolderOpen, House, ListTodo, LogOut, Plug, Scissors, ShieldCheck, ShoppingCart, SquareKanban, UserRound, type LucideIcon } from "lucide-react";
import { useCan } from "@/components/auth/role-context";
import { createClient } from "@/lib/supabase/client";
import { initials } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { PushToggle } from "@/components/notifications/push-toggle";
import { useUnreadCount } from "@/components/notifications/use-unread-count";
import { useCutList } from "@/components/cut-list/use-cut-list";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** another site: opens in a new tab */
  external?: boolean;
  /** hidden unless the viewer can manage users */
  adminOnly?: boolean;
}

/**
 * Task tracking moved here. The old screens (/tasks, /calendar, /subgroups) are
 * unlinked but still open by URL, so old notifications and tasks stay readable.
 */
const BEARTASKS_URL = "https://beartasks.fly.dev";

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Home",
    items: [
      { href: "/", label: "Home", icon: House },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Parts",
    items: [
      { href: "/board", label: "Board", icon: SquareKanban },
      { href: "/library", label: "Library", icon: FolderOpen },
      { href: "/cut-list", label: "Cut list", icon: Scissors },
      { href: "/orders", label: "Orders", icon: ShoppingCart },
    ],
  },
  {
    label: "Tasks",
    items: [
      { href: BEARTASKS_URL, label: "BearTasks", icon: ListTodo, external: true },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/profile", label: "Profile", icon: UserRound },
      { href: "/integrations", label: "Integrations", icon: Plug },
      { href: "/users", label: "Users", icon: ShieldCheck, adminOnly: true },
    ],
  },
];

interface Props {
  userName: string;
  userAvatar: string | null;
}

/** App navigation sidebar — icon-collapsible on desktop, sheet on mobile. */
export function AppSidebar({ userName, userAvatar }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const unread = useUnreadCount();
  const cutListCount = useCutList().length;
  const can = useCan();
  const navGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || can.manageUsers),
  }));

  const signOut = async () => {
    const { error } = await createClient().auth.signOut();
    if (error) {
      toast.error("Could not sign out");
      return;
    }
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : href === "/board"
        ? pathname.startsWith("/board") || pathname.startsWith("/parts")
        : pathname.startsWith(href);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/" />}
              className="font-semibold"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
                BP
              </span>
              <span className="truncate">BearParts</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    tooltip={item.label}
                    render={item.external ? <a href={item.href} target="_blank" rel="noreferrer" /> : <Link href={item.href} />}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                    {item.external && <ExternalLink className="ml-auto text-muted-foreground" />}
                  </SidebarMenuButton>
                  {item.href === "/notifications" && unread > 0 && (
                    <SidebarMenuBadge
                      aria-label={`${unread} unread`}
                      className="rounded-full bg-primary text-primary-foreground"
                    >
                      {unread > 99 ? "99+" : unread}
                    </SidebarMenuBadge>
                  )}
                  {item.href === "/cut-list" && cutListCount > 0 && (
                    <SidebarMenuBadge aria-label={`${cutListCount} parts`}>{cutListCount}</SidebarMenuBadge>
                  )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<SidebarMenuButton size="lg" tooltip={userName} />}
              >
                <Avatar className="size-8">
                  {userAvatar && <AvatarImage src={userAvatar} alt={userName} referrerPolicy="no-referrer" />}
                  <AvatarFallback className="text-xs">{initials(userName)}</AvatarFallback>
                </Avatar>
                <span className="truncate text-sm">{userName}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel className="truncate">{userName}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <PushToggle />
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
