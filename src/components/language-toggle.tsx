import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";

export function LanguageToggle() {
  return (
    <form action={setLocale} className="flex gap-2">
      <Button type="submit" name="locale" value="en" variant="outline" size="sm">
        English
      </Button>
      <Button type="submit" name="locale" value="hi" variant="outline" size="sm">
        हिन्दी
      </Button>
    </form>
  );
}
