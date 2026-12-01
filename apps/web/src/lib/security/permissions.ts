export const roles = ["SUPER_ADMIN", "NETWORK_ENGINEER", "VIEWER"] as const;
export type Role = typeof roles[number];

export const permissions = ["analytics:read", "alerts:read", "alerts:resolve", "devices:read_full", "devices:read_masked",
  "devices:write", "devices:reboot", "devices:delete", "users:manage", "audit:read", "settings:write"] as const;
export type Permission = typeof permissions[number];

const grants: Record<Role, ReadonlySet<Permission>> = {
  SUPER_ADMIN: new Set(["analytics:read", "alerts:read", "alerts:resolve", "devices:read_full", "devices:write", "devices:reboot",
    "devices:delete", "users:manage", "audit:read", "settings:write"]),
  NETWORK_ENGINEER: new Set(["analytics:read", "alerts:read", "alerts:resolve", "devices:read_full", "devices:reboot"]),
  VIEWER: new Set(["analytics:read", "alerts:read", "devices:read_masked"]),
};

export const can = (role: Role, permission: Permission): boolean => grants[role]?.has(permission) ?? false;
