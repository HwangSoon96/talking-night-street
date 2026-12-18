const ARRIVAL_CODE = /^(?:qr-)?([nsch])$/i;

export function arrivalShop(code: string): string | null {
  const matched = ARRIVAL_CODE.exec(code);
  return matched ? matched[1].toUpperCase() : null;
}

export function arrivalPath(code: string | undefined, shopId: string): string {
  return `/v/${code && arrivalShop(code) ? code : shopId}`;
}
