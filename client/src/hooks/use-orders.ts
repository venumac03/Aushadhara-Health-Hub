import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";

export function useOrders(
  params?: { pharmacyId?: number; deliveryPartnerId?: number; status?: string; limit?: number },
  options?: { enabled?: boolean; refetchInterval?: number },
) {
  return useQuery({
    queryKey: [api.orders.list.path, params],
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.pharmacyId !== undefined) searchParams.set("pharmacyId", String(params.pharmacyId));
      if (params?.deliveryPartnerId !== undefined) searchParams.set("deliveryPartnerId", String(params.deliveryPartnerId));
      if (params?.status) searchParams.set("status", params.status);
      if (params?.limit !== undefined) searchParams.set("limit", String(params.limit));
      const url = `${api.orders.list.path}?${searchParams.toString()}`;
      const res = await apiRequest("GET", url);
      return api.orders.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      pharmacyId: number;
      deliveryAddress: string;
      userLat?: string;
      userLng?: string;
      items: Array<{ medicineId: number; quantity: number }>;
    }) => {
      const validated = api.orders.create.input.parse(payload);
      const res = await apiRequest("POST", api.orders.create.path, validated);
      return api.orders.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.orders.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.medicines.list.path] });
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: number; orderStatus: "PLACED" | "CONFIRMED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED" }) => {
      const url = buildUrl(api.orders.updateStatus.path, { id: payload.id });
      const validated = api.orders.updateStatus.input.parse({ orderStatus: payload.orderStatus });
      const res = await apiRequest("PATCH", url, validated);
      return api.orders.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.orders.list.path] }),
  });
}

export function useAssignOrderDelivery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: number; deliveryPartnerId?: number }) => {
      const url = buildUrl(api.orders.assignDelivery.path, { id: payload.id });
      const validated = api.orders.assignDelivery.input.parse({ deliveryPartnerId: payload.deliveryPartnerId });
      const res = await apiRequest("PATCH", url, validated);
      return api.orders.assignDelivery.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.orders.list.path] }),
  });
}

