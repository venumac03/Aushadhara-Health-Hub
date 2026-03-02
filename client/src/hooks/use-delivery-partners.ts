import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertDeliveryPartner } from "@shared/schema";

export function useDeliveryPartners() {
  return useQuery({
    queryKey: [api.deliveryPartners.list.path],
    queryFn: async () => {
      const res = await apiRequest("GET", api.deliveryPartners.list.path);
      return api.deliveryPartners.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateDeliveryPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertDeliveryPartner) => {
      const validated = api.deliveryPartners.create.input.parse(data);
      const res = await apiRequest("POST", api.deliveryPartners.create.path, validated);
      return api.deliveryPartners.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.deliveryPartners.list.path] }),
  });
}

export function useUpdateDeliveryPartnerStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const url = buildUrl(api.deliveryPartners.updateStatus.path, { id });
      const validated = api.deliveryPartners.updateStatus.input.parse({ status });
      const res = await apiRequest("PATCH", url, validated);
      return api.deliveryPartners.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.deliveryPartners.list.path] }),
  });
}

export function useToggleDeliveryPartnerOnline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isOnline, lat, lng }: { id: number; isOnline: boolean; lat?: number; lng?: number }) => {
      const url = buildUrl(api.deliveryPartners.toggleOnline.path, { id });
      const validated = api.deliveryPartners.toggleOnline.input.parse({ isOnline, lat, lng });
      const res = await apiRequest("PATCH", url, validated);
      return api.deliveryPartners.toggleOnline.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.deliveryPartners.list.path] }),
  });
}
