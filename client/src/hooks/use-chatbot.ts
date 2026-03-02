import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";

export function useChatbot() {
  return useMutation({
    mutationFn: async (content: string) => {
      const validated = api.chatbot.message.input.parse({ content });
      const res = await apiRequest("POST", api.chatbot.message.path, validated);
      return api.chatbot.message.responses[200].parse(await res.json());
    },
  });
}
