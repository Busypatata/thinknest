import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage, send } from '../api/client';

interface Request { method: 'post' | 'patch' | 'delete'; url: string; body?: unknown }

/** A server write: reports only what the backend confirmed, then refetches the affected data. */
export function useAction(invalidate: unknown[][] = [], onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, url, body }: Request) => send(method, url, body),
    onSuccess: async (res) => {
      toast.success(res.message);
      await Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      onDone?.();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
