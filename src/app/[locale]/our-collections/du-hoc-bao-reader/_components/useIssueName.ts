import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";

import { formatIssueDate, type IssueContents } from "../_data/issues";

type Issue = Pick<IssueContents, "so" | "date" | "han">;

/** How the page names an Issue: by its Số, and its date where it prints one. */
export function useIssueName() {
  const t = useTranslations("DuHocBaoReader");
  const locale = useLocale();
  return useMemo(() => {
    const dated = (issue: Issue, name: string) => {
      const date = formatIssueDate(issue, locale);
      return date ? t("issueDate", { issue: name, date }) : name;
    };
    const short = ({ so }: Issue) =>
      so ? t("issue", { so }) : t("unknownIssue");
    return {
      short,
      date: (issue: Issue) => formatIssueDate(issue, locale),
      full: (issue: Issue) => dated(issue, short(issue)),
      cite: (issue: Issue) =>
        dated(
          issue,
          issue.so ? t("cite", { so: issue.so }) : t("citeUnknownIssue")
        ),
    };
  }, [t, locale]);
}
