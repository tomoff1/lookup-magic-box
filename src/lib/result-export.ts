import { groupFields } from "@/lib/field-labels";

export interface ExportableRecord {
  source: string;
  category?: string;
  fields: Record<string, string>;
}

export function formatResultsAsTxt(params: {
  query: string;
  searchType: string;
  records: ExportableRecord[];
  createdAt?: string;
}): string {
  const date = params.createdAt
    ? new Date(params.createdAt).toLocaleString("fr-FR")
    : new Date().toLocaleString("fr-FR");

  const lines: string[] = [
    "============================================================",
    "LOOKUPDB — RAPPORT DE RECHERCHE",
    "============================================================",
    `Module   : ${params.searchType}`,
    `Requête  : ${params.query}`,
    `Date     : ${date}`,
    `Total    : ${params.records.length} résultat(s)`,
    "============================================================",
    "",
  ];

  if (params.records.length === 0) {
    lines.push("Aucun enregistrement trouvé.");
    return lines.join("\n");
  }

  params.records.forEach((record, index) => {
    lines.push(`--- Résultat #${index + 1}${record.category ? ` (${record.category})` : ""} ---`);
    const groups = groupFields(record.fields);
    for (const group of groups) {
      if (group.title) lines.push(`[${group.title}]`);
      for (const item of group.items) {
        lines.push(`  ${item.label} : ${item.value}`);
      }
    }
    lines.push("");
  });

  return lines.join("\n");
}

export function formatResultsAsCsv(records: ExportableRecord[]): string {
  const keys = Array.from(new Set(records.flatMap((r) => Object.keys(r.fields))));
  const escapeCell = (v: string) => {
    const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  };
  return [
    ["source", ...keys].map(escapeCell).join(","),
    ...records.map((r) => [r.source || "LookupDB", ...keys.map((k) => r.fields[k] ?? "")].map(escapeCell).join(",")),
  ].join("\n");
}

export function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}