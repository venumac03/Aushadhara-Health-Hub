import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import type { AppLanguage } from "@/lib/language";

export function useTranslation(text: string, language: AppLanguage) {
  return useQuery({
    queryKey: [api.translations.translate.path, language, text],
    enabled: language !== "en" && !!text.trim(),
    staleTime: 1000 * 60 * 60 * 24,
    queryFn: async () => {
      const payload = api.translations.translate.input.parse({
        language,
        texts: [text],
      });
      const res = await apiRequest("POST", api.translations.translate.path, payload);
      const body = api.translations.translate.responses[200].parse(await res.json());
      return body.translations[0] || text;
    },
  });
}
