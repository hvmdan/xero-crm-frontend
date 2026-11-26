import { useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { useAuth } from './AuthProvider';
import { getAccessToken } from '@/lib/api/client';
import type { NotificationRecord } from '@/lib/api/communications';

function socketUrl(): string {
  const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  return new URL(base).origin;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = getAccessToken();
    if (status !== 'authenticated' || !token) return;

    const socket = io(`${socketUrl()}/notifications`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socket.on('notification', (_payload: NotificationRecord) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [status, queryClient]);

  return <>{children}</>;
}
