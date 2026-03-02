import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertMedicine } from "@shared/schema";

export function useMedicines(params?: { query?: string; pharmacyId?: number; isEmergency?: boolean }) {
  return useQuery({
    queryKey: [api.medicines.list.path, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.query) searchParams.set("query", params.query);
      if (params?.pharmacyId) searchParams.set("pharmacyId", params.pharmacyId.toString());
      if (params?.isEmergency) searchParams.set("isEmergency", params.isEmergency.toString());
      
      const url = `${api.medicines.list.path}?${searchParams.toString()}`;
      const res = await apiRequest("GET", url);
      return api.medicines.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateMedicine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertMedicine) => {
      const validated = api.medicines.create.input.parse(data);
      const res = await apiRequest("POST", api.medicines.create.path, validated);
      return api.medicines.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.medicines.list.path] }),
  });
}

export function useUpdateMedicine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: number } & Partial<InsertMedicine>) => {
      const url = buildUrl(api.medicines.update.path, { id });
      const validated = api.medicines.update.input.parse(updates);
      const res = await apiRequest("PATCH", url, validated);
      return api.medicines.update.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.medicines.list.path] }),
  });
}

export function useDeleteMedicine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.medicines.delete.path, { id });
      await apiRequest("DELETE", url);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.medicines.list.path] }),
  });
}
