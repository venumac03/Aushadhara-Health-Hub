import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";

export function useCareCenters(params?: { type?: "HOSPITAL" | "CLINIC"; query?: string }) {
  return useQuery({
    queryKey: [api.careCenters.list.path, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.type) searchParams.set("type", params.type);
      if (params?.query) searchParams.set("query", params.query);
      const url = searchParams.toString()
        ? `${api.careCenters.list.path}?${searchParams.toString()}`
        : api.careCenters.list.path;
      const res = await apiRequest("GET", url);
      return api.careCenters.list.responses[200].parse(await res.json());
    },
  });
}
