import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ContactFormDialog } from './ContactFormDialog';
import { contactsApi, customersApi, type Contact } from '@/lib/api/customers';
import { associationsApi } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function ContactDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const contact = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => contactsApi.getContact(id),
    enabled: Boolean(id),
  });
  const activities = useQuery({
    queryKey: ['contacts', id, 'activities'],
    queryFn: () => associationsApi.activitiesForContact(id),
    enabled: Boolean(id) && hasPermission('activities:read'),
  });
  const customerOptions = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: editing && hasPermission('customers:read'),
  });

  const record = contact.data?.data;
  const customers = (customerOptions.data?.data ?? []).map((customer) => ({
    value: customer.id,
    label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
  }));

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['contacts', id] });

  const handleDelete = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await contactsApi.removeContact(record.id);
      toast.success('Contact deleted.');
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      navigate('/contacts', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (contact.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }
  if (contact.isError || !record) {
    return (
      <ErrorState
        message={contact.error ? toMessage(contact.error) : 'Contact not found.'}
        onRetry={() => void contact.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/contacts')} aria-label="Back to contacts">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                {record.firstName} {record.lastName ?? ''}
              </h2>
              {record.isPrimary && <Badge>Primary contact</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.jobTitle || 'Contact'} · Added {formatDate(record.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {hasPermission('contacts:write') && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          )}
          {hasPermission('contacts:delete') && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Contact information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Info icon={Mail} label="Email" value={record.email || '—'} />
            <Info icon={Phone} label="Phone" value={record.phone || '—'} />
            <Info icon={Building2} label="Customer" value={record.customer?.companyName || '—'} />
            <Info label="Job title" value={record.jobTitle || '—'} />
          </CardContent>
          {record.notes && (
            <CardContent className="border-t border-border pt-4">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{record.notes}</p>
            </CardContent>
          )}
          {record.customer?.id && (
            <CardContent className="border-t border-border pt-4">
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => navigate(`/customers/${record.customer?.id}`)}
              >
                View customer record →
              </Button>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recent activities</CardTitle>
          </CardHeader>
          <CardContent className="min-h-[140px]">
            {!hasPermission('activities:read') ? (
              <EmptyState message="You do not have permission to view activities." />
            ) : activities.isError ? (
              <ErrorState message={toMessage(activities.error)} onRetry={() => void activities.refetch()} />
            ) : activities.data?.data.length ? (
              <ul className="space-y-3">
                {activities.data.data.map((item) => (
                  <li key={item.id} className="border-b border-border/50 pb-2 last:border-0">
                    <p className="truncate text-sm font-medium">{item.subject || item.type}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(item.occurredAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No activities recorded for this contact." />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Internal notes</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState message="The current API does not support listing notes by contact. Contact notes cannot be shown here without a backend filter." />
        </CardContent>
      </Card>

      <ContactFormDialog
        open={editing}
        onOpenChange={setEditing}
        contact={record as Contact}
        customers={customers}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete contact?"
        description="This contact will be permanently removed. This cannot be undone."
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon?: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm">{value}</p>
      </div>
    </div>
  );
}
