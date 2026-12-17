import qrcode from "qrcode-generator";

export const guest = () => location.origin + "/guest?from=Y01";

export function qr(u) {
  const q = qrcode(0, "M");
  q.addData(u);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="손님 화면 QR"><path d="${d}" fill="#17233F"/></svg>`;
}
