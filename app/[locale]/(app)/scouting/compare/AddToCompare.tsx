"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { scoutingInputClass } from "../scoutingUi";

// "Add a player" to the comparison: picking one reloads with them added.
export default function AddToCompare({
  currentIds,
  options,
}: {
  currentIds: string[];
  options: { id: string; name: string }[];
}) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  return (
    <select
      value=""
      onChange={(e) => {
        if (e.target.value) router.push(`/scouting/compare?ids=${[...currentIds, e.target.value].join(",")}`);
      }}
      aria-label={t("scoutingCompareAdd")}
      className={`${scoutingInputClass} w-auto bg-surface`}
    >
      <option value="">{t("scoutingCompareAdd")}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}
