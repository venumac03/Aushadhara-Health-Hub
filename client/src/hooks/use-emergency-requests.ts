import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertEmergencyRequest } from "@shared/schema";

export function useEmergencyRequests(
  params?: { status?: string; deliveryPartnerId?: number; pharmacyId?: number; limit?: number },
  options?: { enabled?: boolean; refetchInterval?: number },
) {
  return useQuery({
    queryKey: [api.emergencyRequests.list.path, params],
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set("status", params.status);
      if (params?.deliveryPartnerId !== undefined) searchParams.set("deliveryPartnerId", String(params.deliveryPartnerId));
      if (params?.pharmacyId !== undefined) searchParams.set("pharmacyId", String(params.pharmacyId));
      if (params?.limit !== undefined) searchParams.set("limit", String(params.limit));
      const url = `${api.emergencyRequests.list.path}?${searchParams.toString()}`;
      
      const res = await apiRequest("GET", url);
      return api.emergencyRequests.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateEmergencyRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertEmergencyRequest) => {
      const validated = api.emergencyRequests.create.input.parse(data);
      const res = await apiRequest("POST", api.emergencyRequests.create.path, validated);
      return api.emergencyRequests.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.emergencyRequests.list.path] }),
  });
}

export function useUpdateEmergencyRequestStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      deliveryPartnerId,
    }: {
      id: number;
      status: string;
      deliveryPartnerId?: number;
    }) => {
      const url = buildUrl(api.emergencyRequests.updateStatus.path, { id });
      const validated = api.emergencyRequests.updateStatus.input.parse({ status, deliveryPartnerId });
      const res = await apiRequest("PATCH", url, validated);
      return api.emergencyRequests.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.emergencyRequests.list.path] }),
  });
}
