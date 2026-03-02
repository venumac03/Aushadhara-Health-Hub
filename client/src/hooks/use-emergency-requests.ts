import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertEmergencyRequest } from "@shared/schema";

export function useEmergencyRequests(params?: { status?: string }) {
  return useQuery({
    queryKey: [api.emergencyRequests.list.path, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set("status", params.status);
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
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const url = buildUrl(api.emergencyRequests.updateStatus.path, { id });
      const validated = api.emergencyRequests.updateStatus.input.parse({ status });
      const res = await apiRequest("PATCH", url, validated);
      return api.emergencyRequests.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.emergencyRequests.list.path] }),
  });
}
