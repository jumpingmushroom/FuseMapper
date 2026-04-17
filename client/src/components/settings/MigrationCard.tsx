import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SwatchPicker } from '@/components/ui/SwatchPicker';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { RoomColorMigrationLog, RoomColorUpdate } from '@fusemapper/shared';

async function fetchMigrationLog(): Promise<RoomColorMigrationLog | null> {
  const res = await fetch('/api/migrations/room-colors');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to fetch migration log');
  const json = await res.json();
  return json.data as RoomColorMigrationLog;
}

export function MigrationCard() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['migrations', 'room-colors'],
    queryFn: fetchMigrationLog,
  });

  const overrideMutation = useMutation({
    mutationFn: async ({ id, after }: { id: string; after: string }) => {
      const res = await fetch(`/api/migrations/room-colors/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ after }),
      });
      if (!res.ok) throw new Error('Override failed');
      const json = await res.json();
      return json.data as RoomColorUpdate;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<RoomColorMigrationLog | null>(
        ['migrations', 'room-colors'],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            updates: old.updates.map(u => u.id === updated.id ? { ...u, after: updated.after } : u),
          };
        }
      );
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/migrations/room-colors/dismiss', { method: 'POST' });
      if (!res.ok) throw new Error('Dismiss failed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['migrations', 'room-colors'] });
    },
  });

  if (isLoading || !data || data.dismissedAt) return null;

  return (
    <Card>
      <CardHeader
        title="Room Color Migration"
        subtitle={`Colors were updated to the new swatch palette on ${new Date(data.migratedAt).toLocaleDateString()}. Review and override below.`}
      />
      <CardBody className="space-y-4">
        <ul className="divide-y divide-gray-100">
          {data.updates.map(u => (
            <li key={u.id} className="flex items-center gap-3 py-3">
              <span className="flex-1 text-sm font-medium text-gray-800">{u.name}</span>
              <span
                className="w-6 h-6 rounded flex-shrink-0 border border-gray-200"
                style={{ backgroundColor: u.before }}
                title={`Before: ${u.before}`}
              />
              <span className="text-gray-400 text-xs">→</span>
              <span
                className="w-6 h-6 rounded flex-shrink-0 border border-gray-200"
                style={{ backgroundColor: u.after }}
                title={`After: ${u.after}`}
              />
              <div className="flex-shrink-0">
                <SwatchPicker
                  value={u.after}
                  onChange={(swatch) => overrideMutation.mutate({ id: u.id, after: swatch })}
                />
              </div>
            </li>
          ))}
        </ul>
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => dismissMutation.mutate()}
            loading={dismissMutation.isPending}
          >
            Dismiss
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
