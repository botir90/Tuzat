import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ActiveGuaranteeDto,
  ApplianceDto,
  BeforeAfterDto,
  FavoriteMasterDto,
  MyMasterDto,
  SavedAddressDto,
  UpsertApplianceBody,
  UpsertSavedAddressBody,
} from '@usta/shared';
import { useAuth } from '@/auth/store';
import { api } from './client';

const useSignedIn = () => useAuth((s) => s.status === 'signedIn');

export function useAppliances() {
  return useQuery({
    queryKey: ['me', 'appliances'],
    queryFn: () => api<ApplianceDto[]>('/me/appliances'),
    enabled: useSignedIn(),
  });
}

export function useSaveAppliance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: UpsertApplianceBody }) =>
      api<ApplianceDto>(id ? `/me/appliances/${id}` : '/me/appliances', {
        method: id ? 'PUT' : 'POST',
        body,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'appliances'] }),
  });
}

export function useDeleteAppliance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/me/appliances/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'appliances'] }),
  });
}

export function useAddresses() {
  return useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => api<SavedAddressDto[]>('/me/addresses'),
    enabled: useSignedIn(),
  });
}

export function useAddAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpsertSavedAddressBody) =>
      api<SavedAddressDto>('/me/addresses', { method: 'POST', body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/me/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] }),
  });
}

export function useFavorites() {
  return useQuery({
    queryKey: ['me', 'favorites'],
    queryFn: () => api<FavoriteMasterDto[]>('/me/favorites'),
    enabled: useSignedIn(),
  });
}

export function useIsFavorite(masterId: string) {
  return useQuery({
    queryKey: ['me', 'favorites', masterId],
    queryFn: () => api<{ favorite: boolean }>(`/me/favorites/${masterId}`),
    enabled: useSignedIn(),
  });
}

export function useToggleFavorite(masterId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (favorite: boolean) =>
      api<{ favorite: boolean }>(`/me/favorites/${masterId}`, {
        method: favorite ? 'PUT' : 'DELETE',
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(['me', 'favorites', masterId], result);
      void queryClient.invalidateQueries({ queryKey: ['me', 'favorites'], exact: true });
    },
  });
}

export function useGuarantees() {
  return useQuery({
    queryKey: ['me', 'guarantees'],
    queryFn: () => api<ActiveGuaranteeDto[]>('/me/guarantees'),
    enabled: useSignedIn(),
  });
}

export function useBeforeAfter(regionId: string | null) {
  const query = regionId ? `?regionId=${encodeURIComponent(regionId)}` : '';
  return useQuery({
    queryKey: ['before-after', regionId],
    queryFn: () => api<BeforeAfterDto[]>(`/catalog/before-after${query}`, { auth: false }),
    staleTime: 10 * 60_000,
  });
}

/** "Your masters": masters this customer finished jobs with. */
export function useMyMasters() {
  return useQuery({
    queryKey: ['me', 'my-masters'],
    queryFn: () => api<MyMasterDto[]>('/me/my-masters'),
    enabled: useSignedIn(),
  });
}
