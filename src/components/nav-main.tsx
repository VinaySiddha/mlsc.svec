'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";

export interface NavMainItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  isActive?: boolean;
  items?: {
    title: string;
    url: string;
    icon?: LucideIcon;
  }[];
}

export function NavMain({
  items,
  label = "Platform",
}: {
  items: NavMainItem[];
  label?: string;
}) {
  const pathname = usePathname();

  return (
    <SidebarGroup className="px-2.5 py-1.5">
      <SidebarGroupLabel className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
        {label}
      </SidebarGroupLabel>
      <SidebarMenu className="gap-0.5">
        {items.map((item) => {
          const isExactActive =
            item.url !== "#" &&
            (item.url === "/admin"
              ? pathname === "/admin"
              : pathname === item.url || pathname.startsWith(`${item.url}/`));
          const isChildActive = Boolean(
            item.items?.some(
              (sub) =>
                pathname === sub.url ||
                (sub.url !== "/admin" &&
                  sub.url !== "/admin/events" &&
                  pathname.startsWith(`${sub.url}/`))
            )
          );
          const isParentActive = isExactActive || isChildActive;
          const hasChildren = Boolean(item.items && item.items.length > 0);

          if (!hasChildren) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  tooltip={item.title}
                  isActive={isExactActive}
                  className={cn(
                    "h-9 rounded-xl px-2.5 text-[13px] font-medium transition-all",
                    isExactActive
                      ? "bg-[#4285F4]/15 text-white shadow-[inset_0_0_0_1px_rgba(66,133,244,0.28)] hover:bg-[#4285F4]/20 hover:text-white"
                      : "text-white/65 hover:bg-white/[0.05] hover:text-white"
                  )}
                >
                  <Link href={item.url}>
                    {item.icon && (
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isExactActive ? "text-[#4285F4]" : "text-white/45"
                        )}
                      />
                    )}
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={isParentActive}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    tooltip={item.title}
                    isActive={isParentActive}
                    className={cn(
                      "h-9 rounded-xl px-2.5 text-[13px] font-medium transition-all",
                      isParentActive
                        ? "bg-white/[0.06] text-white hover:bg-white/[0.09] hover:text-white"
                        : "text-white/65 hover:bg-white/[0.05] hover:text-white"
                    )}
                  >
                    {item.icon && (
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isParentActive ? "text-[#4285F4]" : "text-white/45"
                        )}
                      />
                    )}
                    <span>{item.title}</span>
                    <ChevronRight className="ml-auto h-3.5 w-3.5 text-white/35 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub className="ml-4 border-l border-white/[0.08] pl-2.5 py-1 space-y-0.5">
                    {item.items?.map((subItem) => {
                      const isSubActive = pathname === subItem.url;
                      return (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isSubActive}
                            className={cn(
                              "h-8 rounded-lg px-2.5 text-xs font-medium transition-colors gap-2",
                              isSubActive
                                ? "bg-[#4285F4]/15 text-[#7AB0FF] hover:bg-[#4285F4]/20 hover:text-white"
                                : "text-white/55 hover:bg-white/[0.05] hover:text-white"
                            )}
                          >
                            <Link href={subItem.url}>
                              {subItem.icon && (
                                <subItem.icon
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0",
                                    isSubActive ? "text-[#4285F4]" : "text-white/40"
                                  )}
                                />
                              )}
                              <span>{subItem.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
