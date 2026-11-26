import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { authApi } from '@/lib/api/auth';
import { toMessage } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { FormField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { formatDate } from '@/lib/utils';

export function SecurityPage() {
  const { user, refreshUser, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [enableResult, setEnableResult] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [regenPassword, setRegenPassword] = useState('');
  const [regenCode, setRegenCode] = useState('');
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => authApi.sessions() });

  const run = async (action: () => Promise<void>, message: string) => {
    setBusy(true);
    try { await action(); toast.success(message); }
    catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Security settings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Password, two-factor authentication and active sessions.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><KeyRound className="h-4 w-4" /> Change password</CardTitle><CardDescription>Changing your password revokes all active sessions.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Current password"><Input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></FormField>
            <FormField label="New password" hint="8+ characters with upper, lower case and a number."><Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></FormField>
            <Button
              disabled={busy || !currentPassword || !newPassword}
              onClick={() => void run(async () => {
                await authApi.changePassword(currentPassword, newPassword);
                setCurrentPassword(''); setNewPassword('');
                await logout();
              }, 'Password changed. Please sign in again.')}
            >
              Update password
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><ShieldCheck className="h-4 w-4" /> Two-factor authentication</CardTitle>
            <CardDescription>{user?.twoFactorEnabled ? 'TOTP is enabled on your account.' : 'Add an authenticator app for additional security.'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {user?.twoFactorEnabled ? (
              <>
                <div className="flex items-center gap-2"><Badge variant="success">Enabled</Badge></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Password to confirm"><Input type="password" value={disablePassword} onChange={(event) => setDisablePassword(event.target.value)} /></FormField>
                  <FormField label="Current TOTP code"><Input inputMode="numeric" maxLength={6} value={disableCode} onChange={(event) => setDisableCode(event.target.value)} /></FormField>
                </div>
                <Button
                  variant="outline"
                  disabled={busy || !disablePassword || !disableCode}
                  onClick={() => void run(async () => {
                    await authApi.disableTwoFactor(disablePassword, disableCode);
                    setDisablePassword(''); setDisableCode('');
                    await refreshUser();
                  }, 'Two-factor authentication disabled.')}
                >
                  Disable 2FA
                </Button>
              </>
            ) : (
              <>
                {!enableResult ? (
                  <Button disabled={busy} onClick={() => void run(async () => {
                    const response = await authApi.enableTwoFactor();
                    setEnableResult(response.data);
                  }, 'Scan the secret with your authenticator app.')}>Set up 2FA</Button>
                ) : (
                  <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-xs text-muted-foreground">Add this secret to your authenticator app, then confirm with a 6-digit code.</p>
                    <code className="block break-all rounded bg-background p-2 text-sm">{enableResult.secret}</code>
                    <a href={enableResult.otpauthUrl} className="text-xs text-primary hover:underline">Open otpauth URI</a>
                    <div className="flex gap-2">
                      <Input inputMode="numeric" maxLength={6} placeholder="123456" value={verifyCode} onChange={(event) => setVerifyCode(event.target.value)} />
                      <Button
                        disabled={busy || verifyCode.length !== 6}
                        onClick={() => void run(async () => {
                          const response = await authApi.verifyTwoFactor(verifyCode);
                          setRecoveryCodes(response.data.recoveryCodes);
                          setEnableResult(null); setVerifyCode('');
                          await refreshUser();
                        }, 'Two-factor authentication enabled.')}
                      >Verify</Button>
                    </div>
                  </div>
                )}
              </>
            )}
            {recoveryCodes && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-sm font-medium">Save your recovery codes now</p>
                <p className="mt-1 text-xs text-muted-foreground">Each code works once. They will not be shown again.</p>
                <ul className="mt-3 grid gap-1 font-mono text-sm">
                  {recoveryCodes.map((code) => <li key={code}>{code}</li>)}
                </ul>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setRecoveryCodes(null)}>I have saved them</Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Regenerate recovery codes</CardTitle><CardDescription>Requires your password and a current TOTP code. Existing codes are invalidated.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Password"><Input type="password" value={regenPassword} onChange={(event) => setRegenPassword(event.target.value)} /></FormField>
              <FormField label="TOTP code"><Input inputMode="numeric" maxLength={6} value={regenCode} onChange={(event) => setRegenCode(event.target.value)} /></FormField>
            </div>
            <Button
              variant="outline"
              disabled={busy || !regenPassword || regenCode.length !== 6 || !user?.twoFactorEnabled}
              onClick={() => void run(async () => {
                const response = await authApi.regenerateRecoveryCodes(regenPassword, regenCode);
                setRecoveryCodes(response.data.recoveryCodes);
                setRegenPassword(''); setRegenCode('');
              }, 'New recovery codes generated.')}
            >Regenerate codes</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm"><Smartphone className="h-4 w-4" /> Active sessions</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setConfirmLogoutAll(true)}><LogOut className="h-3.5 w-3.5" /> Sign out everywhere</Button>
          </CardHeader>
          <CardContent>
            {sessions.isError ? <ErrorState message={toMessage(sessions.error)} onRetry={() => void sessions.refetch()} />
              : sessions.isPending ? <Skeleton className="h-32 w-full" />
              : sessions.data?.data.length ? (
                <ul className="space-y-2">
                  {sessions.data.data.map((session) => (
                    <li key={session.id} className="rounded-lg border border-border/60 p-3 text-xs">
                      <p className="truncate font-medium">{session.userAgent || 'Unknown device'}</p>
                      <p className="mt-1 text-muted-foreground">{session.ip || 'Unknown IP'} · last active {formatDate(session.lastActiveAt)}</p>
                      <p className="text-muted-foreground">Expires {formatDate(session.expiresAt)}</p>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No active sessions found." />}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmLogoutAll}
        onOpenChange={setConfirmLogoutAll}
        title="Sign out everywhere?"
        description="All sessions and refresh tokens for your account will be revoked, including this one."
        confirmLabel="Sign out"
        busy={busy}
        onConfirm={() => void run(async () => {
          await authApi.logoutAll();
          setConfirmLogoutAll(false);
          await logout();
        }, 'All sessions revoked.')}
      />
    </div>
  );
}
