// giitech-ssm-web/src/utils/idToEmail.ts
/**
 * Convert a Student/Staff ID to a pseudo-email used for Firebase Auth.
 * Example: ST12345 -> st12345@giitech-ssm.com
 *
 * Keeps login for users simple (they enter ID), while Firebase Auth uses email/password.
 */
export const idToEmail = (id: string, tenantId = "astem-ssm-001") => {
  if (!id) return "";
  const normalized = id.toString().trim().toLowerCase().replace(/\s+/g, "");
  const tenant = tenantId.toString().trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return `${normalized}--${tenant}@astem-ssm.com`;
};

