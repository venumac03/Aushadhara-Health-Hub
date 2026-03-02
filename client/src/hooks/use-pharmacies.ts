import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertPharmacy, Pharmacy } from "@shared/schema";

export function usePharmacies() {
  return useQuery({
    queryKey: [api.pharmacies.list.path],
    queryFn: async () => {
      const res = await apiRequest("GET", api.pharmacies.list.path);
      return api.pharmacies.list.responses[200].parse(await res.json());
    },
  });
}

export function usePharmacy(id: number) {
  return useQuery({
    queryKey: [api.pharmacies.get.path, id],
    queryFn: async () => {
      if (!id) return null;
      const url = buildUrl(api.pharmacies.get.path, { id });
      const res = await apiRequest("GET", url);
      if (res.status === 404) return null;
      return api.pharmacies.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreatePharmacy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertPharmacy) => {
      const validated = api.pharmacies.create.input.parse(data);
      const res = await apiRequest("POST", api.pharmacies.create.path, validated);
      return api.pharmacies.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.pharmacies.list.path] }),
  });
}

export function useUpdatePharmacyStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "PENDING" | "APPROVED" | "REJECTED" }) => {
      const url = buildUrl(api.pharmacies.updateStatus.path, { id });
      const res = await apiRequest("PATCH", url, { status });
      return api.pharmacies.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.pharmacies.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.pharmacies.get.path, variables.id] });
    },
  });
}

export function useTogglePharmacyOpen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isOpen }: { id: number; isOpen: boolean }) => {
      const url = buildUrl(api.pharmacies.toggleOpen.path, { id });
      const res = await apiRequest("PATCH", url, { isOpen });
      return api.pharmacies.toggleOpen.responses[200].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.pharmacies.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.pharmacies.get.path, variables.id] });
    },
  });
}
