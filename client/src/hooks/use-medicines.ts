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
      if (params?.pharmacyId !== undefined) searchParams.set("pharmacyId", params.pharmacyId.toString());
      if (params?.isEmergency !== undefined) searchParams.set("isEmergency", params.isEmergency.toString());
      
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

export function useNearbyMedicineSearch(params?: {
  q: string;
  lat?: number;
  lng?: number;
  emergency?: boolean;
}) {
  return useQuery({
    queryKey: [api.medicines.nearbySearch.path, params],
    enabled: !!params?.q?.trim(),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set("q", params!.q.trim());
      if (params?.lat !== undefined) searchParams.set("lat", params.lat.toString());
      if (params?.lng !== undefined) searchParams.set("lng", params.lng.toString());
      if (params?.emergency !== undefined) searchParams.set("emergency", params.emergency.toString());

      const url = `${api.medicines.nearbySearch.path}?${searchParams.toString()}`;
      const res = await apiRequest("GET", url);
      return api.medicines.nearbySearch.responses[200].parse(await res.json());
    },
  });
}

export function useMedicineAvailabilityPrediction(params?: {
  medicineId: number;
  pharmacyId: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: [api.medicines.availabilityPrediction.path, params?.medicineId, params?.pharmacyId],
    enabled: !!params?.medicineId && !!params?.pharmacyId && (params?.enabled ?? true),
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        medicineId: String(params!.medicineId),
        pharmacyId: String(params!.pharmacyId),
      });
      const res = await apiRequest("GET", `${api.medicines.availabilityPrediction.path}?${searchParams.toString()}`);
      return api.medicines.availabilityPrediction.responses[200].parse(await res.json());
    },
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
