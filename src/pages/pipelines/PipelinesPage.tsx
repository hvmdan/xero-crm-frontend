import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Layers3, Plus, Search, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PipelineFormDialog } from './PipelineFormDialog';
import { pipelinesApi, type Pipeline } from '@/lib/api/sales';
import { toMessage } from '@/lib/api/client';

export function PipelinesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('pipelines:write');
  const canDelete = hasPermission('pipelines:delete');

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Pipeline | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Pipeline | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({
    queryKey: ['pipelines', search],
    queryFn: () => pipelinesApi.list({ search: search || undefined, limit: 100 }),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['pipelines'] });

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await pipelinesApi.remove(deleting.id);
      toast.success('Pipeline deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDefault = async (pipeline: Pipeline) => {
    setBusy(true);
    try {
      await pipelinesApi.setDefault(pipeline.id);
      toast.success(`${pipeline.name} is now the default pipeline.`);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Sales pipelines</h2>
          <p className="mt-1 text-sm text-muted-foreground">Configure stages and manage your deal flow.</p>
        </div>
        {canWrite && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New pipeline
          </Button>
        )}
      </div>

      {list.isError ? (
        <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : (list.data?.data ?? []).length === 0 ? (
        <Card>
          <EmptyState message="No pipelines configured. Create one to start tracking deals." />
        </Card>
      ) : (
        <>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search pipelines…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.data?.data.map((pipeline) => (
              <Card
                key={pipeline.id}
                className="group cursor-pointer p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg"
                onClick={() => navigate(`/pipelines/${pipeline.id}`)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Layers3 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{pipeline.name}</p>
                      <p className="text-xs text-muted-foreground">Pipeline</p>
                    </div>
                  </div>
                  {pipeline.isDefault && (
                    <Badge variant="default" className="shrink-0">
                      <Star className="mr-1 h-3 w-3" /> Default
                    </Badge>
                  )}
                </div>
                <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
                  {pipeline.description || 'No description provided.'}
                </p>
                <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
                  <span>{pipeline.stages.length} stages</span>
                  <span>{pipeline._count?.deals ?? 0} deals</span>
                </div>
                <div
                  className="mt-4 flex items-center justify-between border-t border-border pt-3"
                  onClick={(event) => event.stopPropagation()}
                >
                  <span className="flex items-center gap-1 text-xs font-medium text-primary">
                    Open board <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  <div className="flex gap-1">
                    {canWrite && !pipeline.isDefault && (
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => void handleDefault(pipeline)}>
                        Set default
                      </Button>
                    )}
                    {canWrite && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(pipeline);
                          setFormOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(pipeline)}>
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <PipelineFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        pipeline={editing}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete pipeline?"
        description="The backend requires all deals to be moved or deleted before a pipeline can be removed."
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
