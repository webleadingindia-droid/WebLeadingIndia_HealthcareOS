// An organisation's own limits win over its plan's. The database enforces the same rule (migration 0005).
import type { Org, Plan } from "@/types";
import { TODAY } from "@/utils/format";

export function limitsOf(org: Org, plans: Plan[]) {
  const plan = plans.find((p) => p.name === org.plan);
  return { users: org.maxUsers || plan?.users || org.users, branches: org.maxBranches || plan?.branches || org.branches, storageGb: org.maxStorageGb || plan?.storageGb || 1 };
}
export const daysLeft = (expiresOn: string) => Math.round((Date.parse(expiresOn) - Date.parse(TODAY)) / 86_400_000);
