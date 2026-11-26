import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, LogOut } from 'lucide-react';
import { navigation } from '@/config/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { cn, initials } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, hasPermission, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const groups = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
    }))
    .filter((group) => group.items.length > 0);

  const toggleGroup = (label: string) =>
    setCollapsed((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 shrink-0 items-center gap-3 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold tracking-tight text-white shadow-lg shadow-indigo-950/40">
          E
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">Enterprise CRM</p>
          <p className="truncate text-[11px] text-sidebar-muted">Workspace</p>
        </div>
      </div>

      <Separator className="bg-sidebar-border" />

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {groups.map((group) => {
          const isCollapsed = collapsed.includes(group.label);
          return (
            <div key={group.label}>
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                className="mb-1.5 flex w-full items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted transition-colors hover:text-sidebar-foreground"
              >
                <span>{group.label}</span>
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform duration-200', isCollapsed && '-rotate-90')}
                />
              </button>
              {!isCollapsed && (
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = location.pathname === item.path;
                    const Icon = item.icon;
                    return (
                      <li key={item.path}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <NavLink
                              to={item.path}
                              onClick={onNavigate}
                              className={cn(
                                'group flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] font-medium transition-all duration-150',
                                active
                                  ? 'bg-sidebar-accent/15 text-sidebar-accent shadow-[inset_2px_0_0_hsl(var(--sidebar-accent))]'
                                  : 'text-sidebar-muted hover:bg-white/5 hover:text-sidebar-foreground',
                              )}
                            >
                              <Icon className={cn('h-[17px] w-[17px] shrink-0', active && 'text-sidebar-accent')} />
                              <span className="truncate">{item.label}</span>
                            </NavLink>
                          </TooltipTrigger>
                          <TooltipContent side="right">{item.label}</TooltipContent>
                        </Tooltip>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <Separator className="bg-sidebar-border" />
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar className="h-8 w-8 border border-sidebar-border">
          <AvatarFallback className="bg-sidebar-accent/20 text-sidebar-accent">
            {initials(user?.firstName, user?.lastName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">
            {user ? `${user.firstName} ${user.lastName}` : 'Account'}
          </p>
          <p className="truncate text-[11px] text-sidebar-muted">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Sign out"
          className="rounded-md p-1.5 text-sidebar-muted transition-colors hover:bg-white/5 hover:text-sidebar-foreground"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
