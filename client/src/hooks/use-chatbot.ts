import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { AppLanguage } from "@/lib/language";

type ChatbotInput = {
  content: string;
  language?: AppLanguage;
};

export function useChatbot() {
  return useMutation({
    mutationFn: async ({ content, language }: ChatbotInput) => {
      const validated = api.chatbot.message.input.parse({ content, language });
      const res = await apiRequest("POST", api.chatbot.message.path, validated);
      return api.chatbot.message.responses[200].parse(await res.json());
    },
  });
}
