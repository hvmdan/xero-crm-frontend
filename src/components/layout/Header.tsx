import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronsUpDown, LockKeyhole, LogOut, Menu, Search, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { notificationsApi } from '@/lib/api/communications';
import { allNavItems } from '@/config/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { cn, initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './ThemeToggle';

export function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationsApi.unreadCount(),
    refetchInterval: 30_000,
  });
  const unreadCount = unread.data?.data ?? 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const title = useMemo(
    () => allNavItems.find((item) => item.path === location.pathname)?.label ?? 'Workspace',
    [location.pathname],
  );
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (term ? allNavItems.filter((item) => item.label.toLowerCase().includes(term)) : allNavItems).slice(0, 8);
  }, [query]);

  const handleLogout = async () => {
    await logout();
    toast.success('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border/60 bg-card/90 px-4 lg:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label="Open navigation">
        <Menu className="h-5 w-5" />
      </Button>

      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-aurora-emerald opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-aurora-emerald" />
          </span>
          CRM Console
        </p>
        <h1 className="truncate font-display text-base font-semibold tracking-tight">{title}</h1>
      </div>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setQuery('');
            setSearchOpen(true);
          }}
          className="hidden h-9 w-56 justify-start gap-2 rounded-lg text-muted-foreground sm:flex"
        >
          <Search className="h-4 w-4" />
          <span className="truncate text-sm">Search modules…</span>
          <kbd className="ml-auto rounded border border-border/80 bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium">⌘K</kbd>
        </Button>
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setSearchOpen(true)} aria-label="Search modules">
          <Search className="h-[18px] w-[18px]" />
        </Button>

        <ThemeToggle />

        <Button variant="ghost" size="icon" className="relative" asChild aria-label="Notifications">
          <button type="button" onClick={() => navigate('/notifications')}>
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[linear-gradient(135deg,hsl(var(--aurora-iris)),hsl(var(--aurora-cyan)))] px-1 text-[10px] font-semibold text-white shadow-glow-sm">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              )}
            >
              <Avatar className="h-8 w-8 ring-1 ring-primary/30">
                <AvatarFallback>{initials(user?.firstName, user?.lastName)}</AvatarFallback>
              </Avatar>
              <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-2 py-2">
              <p className="truncate text-sm font-semibold">{user ? `${user.firstName} ${user.lastName}` : 'Account'}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/profile')}>
              <UserRound className="h-4 w-4" /> User profile
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/security')}>
              <LockKeyhole className="h-4 w-4" /> Security settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={() => void handleLogout()}>
              <LogOut className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="top-[24%] max-w-xl translate-y-0 p-0">
          <DialogHeader className="border-b border-border/60 px-5 py-4">
            <DialogTitle>Search modules</DialogTitle>
            <DialogDescription>Type a module name and press Enter to open it.</DialogDescription>
          </DialogHeader>
          <div className="p-4">
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. Deals, Reports, Tags"
              onKeyDown={(event) => {
                if (event.key === 'Enter' && results[0]) {
                  navigate(results[0].path);
                  setSearchOpen(false);
                }
              }}
            />
            <div className="mt-3 max-h-72 space-y-1 overflow-y-auto scrollbar-thin">
              {results.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">No modules match “{query}”.</p>
              )}
              {results.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent/70"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
