import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { InsertReminder } from "@shared/schema";

export function useReminders(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [api.reminders.list.path],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await apiRequest("GET", api.reminders.list.path);
      return api.reminders.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertReminder) => {
      const validated = api.reminders.create.input.parse(data);
      const res = await apiRequest("POST", api.reminders.create.path, validated);
      return api.reminders.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.reminders.list.path] }),
  });
}
