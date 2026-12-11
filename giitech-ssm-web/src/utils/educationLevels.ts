export type EducationLevelKey = "preschool" | "lower_primary" | "upper_primary" | "jhs" | "shs" | "shts" | "nvt" | "primary_jhs";

export function normalizeEducationLevel(value: unknown): EducationLevelKey | "" {
  const text = String(value || "").trim().toLowerCase().replace(/[\s/-]+/g, "_");
  if (/preschool|nursery|kindergarten|^kg$/.test(text)) return "preschool";
  if (/lower.*primary|primary.*lower/.test(text)) return "lower_primary";
  if (/upper.*primary|primary.*upper/.test(text)) return "upper_primary";
  if (/primary|basic/.test(text) && !/jhs|junior/.test(text)) return "primary_jhs";
  if (/jhs|junior/.test(text)) return "jhs";
  if (/shts|technical/.test(text)) return "shts";
  if (/nvt|nvti|vocational|institute|trade/.test(text)) return "nvt";
  if (/shs|senior/.test(text)) return "shs";
  return "";
}

export function educationLevelLabel(value: unknown) {
  return ({ preschool: "Preschool", lower_primary: "Lower Primary", upper_primary: "Upper Primary", jhs: "JHS", primary_jhs: "Primary / JHS", shs: "SHS", shts: "Senior High Technical (SHTS)", nvt: "NVTI / Vocational" } as Record<string, string>)[normalizeEducationLevel(value)] || (String(value || "").trim() || "Not specified");
}
