import { useLanguage } from "@/lib/language";
import { useTranslation } from "@/hooks/use-translation";

export function AutoText({ text }: { text: string | null | undefined }) {
  const safeText = (text ?? "").trim();
  const { language } = useLanguage();
  const { data } = useTranslation(safeText, language);

  if (!safeText) return null;
  return <>{language === "en" ? safeText : data || safeText}</>;
}
