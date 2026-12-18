const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function originForOtherDevices(): string {
  const { protocol, hostname, port, origin } = window.location;
  const lanHost = process.env.NEXT_PUBLIC_LAN_HOST;
  if (!lanHost || !LOCAL_HOSTS.has(hostname)) return origin;
  return `${protocol}//${lanHost}${port ? `:${port}` : ""}`;
}

export function joinUrl(args: {
  path: string;
  spaceId: string;
  invite: string;
  params?: Record<string, string>;
}): string {
  const query = new URLSearchParams(args.params);
  query.set("space", args.spaceId);
  query.set("invite", args.invite);
  return `${originForOtherDevices()}${args.path}?${query.toString()}`;
}
