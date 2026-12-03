export const issueCategories = {
  network_outage: "Network outage",
  power_outage: "Power outage",
  water_supply_issue: "Water supply issue",
  hostel_maintenance: "Hostel maintenance",
  slow_network: "Slow network",
  cannot_connect: "Cannot connect",
  weak_signal: "Weak signal",
  disconnects: "Frequent disconnects",
} as const;

export function isIssueCategory(value: string | null): value is keyof typeof issueCategories {
  return value !== null && Object.hasOwn(issueCategories, value);
}
