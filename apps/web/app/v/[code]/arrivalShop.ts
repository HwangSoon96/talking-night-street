const ARRIVAL_CODE = /^(?:qr-)?([nsch])$/i;

export function arrivalShop(code: string): string | null {
  const matched = ARRIVAL_CODE.exec(code);
  return matched ? matched[1].toUpperCase() : null;
}
