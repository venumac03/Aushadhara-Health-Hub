import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertReservation } from "@shared/schema";

export function useReservations(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [api.reservations.list.path],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await apiRequest("GET", api.reservations.list.path);
      return api.reservations.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertReservation) => {
      const validated = api.reservations.create.input.parse(data);
      const res = await apiRequest("POST", api.reservations.create.path, validated);
      return api.reservations.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.reservations.list.path] }),
  });
}

export function useReservationHistory(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [api.reservations.history.path],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await apiRequest("GET", api.reservations.history.path);
      return api.reservations.history.responses[200].parse(await res.json());
    },
  });
}

export function usePharmacyReservationHistory(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [api.reservations.pharmacyHistory.path],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await apiRequest("GET", api.reservations.pharmacyHistory.path);
      return api.reservations.pharmacyHistory.responses[200].parse(await res.json());
    },
  });
}
