import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateOfferBody,
  FeedItemDto,
  MasterEarningsDto,
  MasterProfileBody,
  MasterProfileDto,
  MasterQrCard,
  OfferDto,
  TelegramLinkDto,
  TelegramSettings,
} from '@usta/shared';
import { ApiRequestError, api } from './client';

/** null = the master has not filled the profile yet (onboarding needed). */
export function useMasterProfile() {
  return useQuery({
    queryKey: ['master', 'profile'],
    queryFn: async () => {
      try {
        return await api<MasterProfileDto>('/master/profile');
      } catch (error) {
        if (error instanceof ApiRequestError && error.code === 'NOT_FOUND') return null;
        throw error;
      }
    },
  });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: MasterProfileBody) =>
      api<MasterProfileDto>('/master/profile', { method: 'PUT', body }),
    onSuccess: (profile) => queryClient.setQueryData(['master', 'profile'], profile),
  });
}

export function useSetAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (isAvailable: boolean) =>
      api<MasterProfileDto>('/master/availability', { method: 'PUT', body: { isAvailable } }),
    onSuccess: (profile) => {
      queryClient.setQueryData(['master', 'profile'], profile);
      void queryClient.invalidateQueries({ queryKey: ['master', 'feed'] });
    },
  });
}

export function useFeed(enabled: boolean) {
  return useQuery({
    queryKey: ['master', 'feed'],
    queryFn: () => api<FeedItemDto[]>('/master/feed'),
    enabled,
    // New requests appear without pulling to refresh.
    refetchInterval: 60_000,
  });
}

export function useMasterRequest(id: string) {
  return useQuery({
    queryKey: ['master', 'request', id],
    queryFn: () => api<FeedItemDto>(`/master/requests/${id}`),
  });
}

export function useMyOffers() {
  return useQuery({
    queryKey: ['master', 'offers'],
    queryFn: () => api<FeedItemDto[]>('/master/offers'),
  });
}

export function useSendOffer(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateOfferBody) =>
      api<OfferDto>(`/master/requests/${requestId}/offers`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['master'] }),
  });
}

export function useWithdrawOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (offerId: string) =>
      api<OfferDto>(`/master/offers/${offerId}/withdraw`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['master'] }),
  });
}

/** Earnings screen data (this week, month, recent jobs). */
export function useMasterEarnings() {
  return useQuery({
    queryKey: ['master', 'earnings'],
    queryFn: () => api<MasterEarningsDto>('/master/earnings'),
  });
}

/** Printable QR card (verified masters only). */
export function useMasterQrCard() {
  return useQuery({
    queryKey: ['master', 'qr-card'],
    queryFn: () => api<MasterQrCard>('/master/qr-card'),
  });
}

// ---------- Telegram notifications (M8) ----------

const TELEGRAM_KEY = ['master', 'telegram'];

export function useTelegramSettings() {
  return useQuery({
    queryKey: TELEGRAM_KEY,
    queryFn: () => api<TelegramSettings>('/master/telegram'),
  });
}

/** A fresh one-time t.me link (the app opens it right away). */
export function useTelegramLink() {
  return useMutation({
    mutationFn: () => api<TelegramLinkDto>('/master/telegram/link', { method: 'POST' }),
  });
}

export function useTelegramToggle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      api<TelegramSettings>('/master/telegram', { method: 'PATCH', body: { enabled } }),
    onSuccess: (data) => queryClient.setQueryData(TELEGRAM_KEY, data),
  });
}

export function useTelegramUnlink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<TelegramSettings>('/master/telegram', { method: 'DELETE' }),
    onSuccess: (data) => queryClient.setQueryData(TELEGRAM_KEY, data),
  });
}
