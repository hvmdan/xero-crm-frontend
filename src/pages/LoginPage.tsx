import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { toMessage } from '@/lib/api/client';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  tenantSlug: z.string().trim().optional(),
  totpCode: z.string().trim().optional(),
  recoveryCode: z.string().trim().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', tenantSlug: '', totpCode: '', recoveryCode: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      const result = await login({
        email: values.email,
        password: values.password,
        tenantSlug: values.tenantSlug || undefined,
        totpCode: values.totpCode || undefined,
        recoveryCode: values.recoveryCode || undefined,
      });
      if (!result.emailVerified) {
        toast.info('Verify your email to unlock all modules.');
        navigate('/verify-email', { replace: true });
        return;
      }
      const target = (location.state as { from?: string } | null)?.from ?? '/dashboard';
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.35),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(139,92,246,0.28),transparent_45%)]" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-bold shadow-lg">
            E
          </div>
          <div>
            <p className="font-semibold tracking-tight">Enterprise CRM</p>
            <p className="text-xs text-slate-400">Sales workspace</p>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            Built for serious sales teams
          </div>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Every relationship,
            <br />
            one clear workspace.
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Leads, accounts, pipelines and conversations — connected in a single, permission-aware
            environment with real-time visibility into your revenue operations.
          </p>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-3">
              <Building2 className="h-4 w-4 text-indigo-300" /> Multi-tenant data isolation
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-indigo-300" /> Role-based access control
            </li>
            <li className="flex items-center gap-3">
              <Sparkles className="h-4 w-4 text-indigo-300" /> Live pipeline analytics
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Enterprise CRM</p>
      </div>

      <main className="relative flex items-center justify-center bg-background px-6 py-12">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[390px] animate-fade-in">
          <div className="mb-8">
            <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-bold text-white lg:hidden">
              E
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Sign in to continue to your workspace.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" type="email" autoComplete="username" placeholder="you@company.com" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="tenantSlug">Tenant slug <span className="font-normal text-muted-foreground">(if shared email)</span></Label>
              <Input id="tenantSlug" placeholder="acme" {...register('tenantSlug')} />
              {errors.tenantSlug && <p className="text-xs text-destructive">{errors.tenantSlug.message}</p>}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((value) => !value)}
              className="text-xs font-medium text-primary transition-colors hover:underline"
            >
              {showAdvanced ? 'Hide two-factor options' : 'Signing in with two-factor authentication?'}
            </button>

            {showAdvanced && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
                <div className="space-y-2">
                  <Label htmlFor="totpCode">Authenticator code</Label>
                  <Input id="totpCode" inputMode="numeric" maxLength={6} placeholder="123456" {...register('totpCode')} />
                  {errors.totpCode && <p className="text-xs text-destructive">{errors.totpCode.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="recoveryCode">Recovery code</Label>
                  <Input id="recoveryCode" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" {...register('recoveryCode')} />
                  {errors.recoveryCode && <p className="text-xs text-destructive">{errors.recoveryCode.message}</p>}
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null}
              {isSubmitting ? 'Signing in…' : 'Sign in'}
              {!isSubmitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <button type="button" className="hover:text-foreground hover:underline" onClick={() => navigate('/forgot-password')}>
              Forgot password?
            </button>
            <button type="button" className="hover:text-foreground hover:underline" onClick={() => navigate('/register')}>
              Create a workspace
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
