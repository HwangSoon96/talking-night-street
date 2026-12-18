export type Resource =
  | "state"
  | "owner"
  | "recommendation"
  | "guide"
  | "messages"
  | "summary"
  | "archive";

export function queryKey(
  spaceId: string | null,
  role: string,
  resource: Resource,
  ...rest: unknown[]
) {
  return [spaceId ?? "", role, resource, ...rest] as const;
}

export function spaceKey(spaceId: string) {
  return [spaceId] as const;
}
