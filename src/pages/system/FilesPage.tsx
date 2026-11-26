import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, FileText, Search, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { SelectField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { filesApi, type DocumentRecord, type DocumentListQuery } from '@/lib/api/system';
import { customersApi, contactsApi } from '@/lib/api/customers';
import { leadsApi } from '@/lib/api/leads';
import { dealsApi } from '@/lib/api/sales';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'text/plain', 'text/csv', 'application/zip'];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('files:write');
  const canDelete = hasPermission('files:delete');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [entityType, setEntityType] = useState('');
  const [entityId, setEntityId] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<DocumentRecord | null>(null);
  const [preview, setPreview] = useState<{ record: DocumentRecord; url: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const listQuery: DocumentListQuery = {
    page,
    limit: 15,
    sortOrder: 'desc',
    search: debounced || undefined,
    entityType: entityType || undefined,
    entityId: entityType ? entityId || undefined : undefined,
  };
  const key = JSON.stringify(listQuery);
  const list = useQuery({ queryKey: ['files', key], queryFn: () => filesApi.list(listQuery) });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const customers = useQuery({ queryKey: ['customers', 'options'], queryFn: () => customersApi.list({ limit: 100 }), enabled: uploadOpen && hasPermission('customers:read') });
  const contacts = useQuery({ queryKey: ['contacts', 'options'], queryFn: () => contactsApi.listContacts({ limit: 100 }), enabled: uploadOpen && hasPermission('contacts:read') });
  const leads = useQuery({ queryKey: ['leads', 'options'], queryFn: () => leadsApi.list({ limit: 100 }), enabled: uploadOpen && hasPermission('leads:read') });
  const deals = useQuery({ queryKey: ['deals', 'options'], queryFn: () => dealsApi.list({ limit: 100 }), enabled: uploadOpen && hasPermission('deals:read') });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['files'] });

  const items = useMemo(() => {
    return (list.data?.data ?? []).filter((item) => {
      if (type && !item.mimeType.startsWith(type)) return false;
      if (from && new Date(item.createdAt) < new Date(`${from}T00:00:00`)) return false;
      if (to && new Date(item.createdAt) > new Date(`${to}T23:59:59.999`)) return false;
      return true;
    });
  }, [list.data, type, from, to]);

  const entityOptions =
    entityType === 'customer'
      ? (customers.data?.data ?? []).map((item) => ({ value: item.id, label: item.companyName || `${item.firstName} ${item.lastName ?? ''}` }))
      : entityType === 'contact'
        ? (contacts.data?.data ?? []).map((item) => ({ value: item.id, label: `${item.firstName} ${item.lastName ?? ''}` }))
        : entityType === 'lead'
          ? (leads.data?.data ?? []).map((item) => ({ value: item.id, label: `${item.firstName} ${item.lastName ?? ''}${item.company ? ` · ${item.company}` : ''}` }))
          : (deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }));

  const upload = async () => {
    if (!file) return;
    if (file.size > MAX_SIZE) {
      toast.error('File exceeds the 10 MB limit.');
      return;
    }
    if (!ACCEPTED.includes(file.type)) {
      toast.error('Unsupported file type.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      if (entityId) formData.append('entityId', entityId);
      await filesApi.upload(formData);
      toast.success('File uploaded and validated by the server.');
      setUploadOpen(false);
      setFile(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setUploading(false);
    }
  };

  const openPreview = async (record: DocumentRecord) => {
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'].includes(record.mimeType)) {
      toast.info('This format cannot be previewed safely. Download it instead.');
      return;
    }
    setPreviewLoading(true);
    try {
      const blob = await filesApi.blob(record.id);
      setPreview({ record, url: URL.createObjectURL(blob) });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setUploading(true);
    try {
      await filesApi.remove(deleting.id);
      toast.success('File deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Files</h2>
          <p className="mt-1 text-sm text-muted-foreground">Documents stored locally by the backend, scoped to your tenant.</p>
        </div>
        {canWrite && <Button onClick={() => { setFile(null); setUploadOpen(true); }}><Upload className="h-4 w-4" /> Upload file</Button>}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search file names…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="w-40">
            <SelectField
              value={type}
              onChange={setType}
              options={[
                { value: 'image/', label: 'Images' },
                { value: 'application/pdf', label: 'PDF' },
                { value: 'text/', label: 'Text / CSV' },
              ]}
              placeholder="All file types"
            />
          </div>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-40" aria-label="Uploaded from" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-40" aria-label="Uploaded to" />
          <div className="w-40">
            <SelectField
              value={entityType}
              onChange={(value) => { setEntityType(value); setEntityId(''); }}
              options={[
                { value: 'customer', label: 'Customers' },
                { value: 'contact', label: 'Contacts' },
                { value: 'lead', label: 'Leads' },
                { value: 'deal', label: 'Deals' },
              ]}
              placeholder="All records"
            />
          </div>
          {entityType && (
            <div className="w-52">
              <SelectField value={entityId} onChange={setEntityId} options={entityOptions} placeholder={`Select ${entityType}`} />
            </div>
          )}
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            : items.length === 0 ? <EmptyState message="No files match your filters." />
            : (
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileText className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.originalName}</p>
                      <p className="truncate text-xs text-muted-foreground">{item.mimeType} · {formatSize(item.size)} · {formatDate(item.createdAt)}</p>
                    </div>
                    <Badge variant="outline">{item.storageProvider}</Badge>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" disabled={previewLoading} onClick={() => void openPreview(item)} aria-label="Preview"><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => void filesApi.download(item.id, item.originalName)} aria-label="Download"><Download className="h-4 w-4" /></Button>
                      {canDelete && <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleting(item)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{list.data?.meta?.total ?? 0} files</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || list.isPending} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page}</span>
            <Button variant="outline" size="sm" disabled={!list.data?.meta?.hasNext || list.isPending} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Upload file</DialogTitle><DialogDescription>Signature-based MIME checks are enforced by the backend. Maximum 10 MB.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.zip"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <div>
              <p className="mb-1.5 text-sm font-medium">Associate with</p>
              <SelectField value={entityType} onChange={(value) => { setEntityType(value); setEntityId(''); }} options={[
                { value: 'customer', label: 'Customer' },
                { value: 'contact', label: 'Contact' },
                { value: 'lead', label: 'Lead' },
                { value: 'deal', label: 'Deal' },
              ]} placeholder="No record" />
            </div>
            {entityType && (
              <SelectField value={entityId} onChange={setEntityId} options={entityOptions} placeholder={`Select ${entityType}`} />
            )}
            {file && <p className="text-xs text-muted-foreground">{file.name} · {formatSize(file.size)}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)} disabled={uploading}>Cancel</Button>
            <Button onClick={() => void upload()} disabled={!file || uploading || Boolean(entityType && !entityId)}>
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open && preview) URL.revokeObjectURL(preview.url); setPreview(null); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>{preview?.record.originalName}</DialogTitle><DialogDescription>{preview?.record.mimeType}</DialogDescription></DialogHeader>
          {preview?.record.mimeType === 'application/pdf' ? (
            <iframe src={preview.url} className="h-[60vh] w-full rounded border border-border" title="PDF preview" />
          ) : (
            <img src={preview?.url} alt="File preview" className="max-h-[60vh] w-full object-contain" />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete file?" description="The stored file and its metadata will be permanently removed." busy={uploading} onConfirm={() => void handleDelete()} />
    </div>
  );
}
