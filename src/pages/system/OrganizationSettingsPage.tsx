import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Info, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { SelectField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/dashboard/Panel';
import { settingsApi } from '@/lib/api/system';
import { toMessage } from '@/lib/api/client';

export function OrganizationSettingsPage() {
  const queryClient = useQueryClient();
  const { hasPermission, hasRole } = useAuth();
  const canWrite = hasPermission('settings:write');
  const isAdmin = hasRole('ADMIN') || hasRole('SUPER_ADMIN');
  const [text, setText] = useState('{}');
  const [busy, setBusy] = useState(false);

  const settings = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() });

  useEffect(() => {
    if (settings.data?.data) setText(JSON.stringify(settings.data.data.settings ?? {}, null, 2));
  }, [settings.data]);

  const visibilityMode = (() => {
    try {
      const raw = (JSON.parse(text) as Record<string, unknown>).recordVisibility;
      const mode = typeof raw === 'string' ? raw : (raw as Record<string, unknown> | undefined)?.mode;
      return mode === 'TEAM' ? 'TEAM' : 'ALL';
    } catch {
      return 'ALL';
    }
  })();

  const setVisibilityMode = (mode: string) => {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      setText(JSON.stringify({ ...parsed, recordVisibility: { mode } }, null, 2));
    } catch {
      toast.error('Fix the settings JSON before changing visibility.');
    }
  };

  const save = async () => {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Object required');
    } catch {
      toast.error('Settings must be a valid JSON object.');
      return;
    }
    setBusy(true);
    try {
      await settingsApi.update(parsed);
      toast.success('Organization settings saved.');
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (settings.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full rounded-lg" /></div>;
  if (settings.isError || !settings.data?.data) {
    return <ErrorState message={settings.error ? toMessage(settings.error) : 'Settings not available.'} onRetry={() => void settings.refetch()} />;
  }

  const record = settings.data.data;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Organization settings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Tenant profile and persisted configuration.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Building2 className="h-4 w-4" /> Organization</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Name</p><p>{record.name}</p></div>
            <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Plan</p><Badge variant="secondary">{record.plan}</Badge></div>
            <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p><Badge variant={record.status === 'ACTIVE' ? 'success' : 'warning'}>{record.status.toLowerCase()}</Badge></div>
            <p className="text-xs text-muted-foreground">The tenant name, plan and status are managed outside this settings editor.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="text-sm font-medium">Record visibility</p>
              <SelectField
                value={visibilityMode}
                onChange={setVisibilityMode}
                disabled={!isAdmin || !canWrite}
                options={[
                  { value: 'ALL', label: 'All tenant records (default)' },
                  { value: 'TEAM', label: 'Own, team and unassigned records only' },
                ]}
                placeholder="Select mode"
              />
              <p className="text-xs text-muted-foreground">
                {isAdmin
                  ? 'TEAM mode limits records and related data to their owner, the user’s teams, or unassigned records. Administrators retain access.'
                  : 'Only administrators can change this setting.'}
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              The backend stores an arbitrary JSON settings object. Only keys your tenant already uses should be edited. The API does not define dedicated fields for time zone, locale, branding or communication configuration.
            </div>
            <Textarea rows={14} value={text} onChange={(event) => setText(event.target.value)} disabled={!canWrite} className="font-mono text-xs" />
            {canWrite && <Button onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : <><Save className="h-4 w-4" /> Save settings</>}</Button>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
