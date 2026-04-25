/**
 * Open a clean print window with the given HTML body and trigger print.
 * Used for receipts, report cards, and student profiles.
 */
export function printHtml(title: string, bodyHtml: string, schoolName = "School ERP", logoUrl?: string) {
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) return;
  const logoTag = logoUrl ? `<img src="${logoUrl}" alt="logo" style="height:48px;object-fit:contain" />` : "";
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title>
  <style>
    *{box-sizing:border-box} body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111;margin:0;padding:24px}
    .head{display:flex;align-items:center;gap:12px;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:16px}
    .head h1{margin:0;font-size:20px}
    .head .sub{font-size:12px;color:#555}
    h2{font-size:16px;margin:16px 0 8px}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}
    th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}
    th{background:#f3f4f6}
    .row{display:flex;justify-content:space-between;gap:16px;font-size:13px;margin:4px 0}
    .row .l{color:#555}
    .totals{margin-top:12px;font-size:14px}
    .totals .grand{font-weight:700;font-size:16px;border-top:2px solid #111;padding-top:6px;margin-top:6px}
    .footer{margin-top:32px;display:flex;justify-content:space-between;font-size:12px;color:#555}
    .sign{border-top:1px solid #777;margin-top:32px;padding-top:4px;width:180px;text-align:center}
    @media print{ button{display:none} body{padding:0} }
  </style></head><body>
  <div class="head">${logoTag}<div><h1>${schoolName}</h1><div class="sub">${title}</div></div></div>
  ${bodyHtml}
  <script>window.onload=()=>{setTimeout(()=>window.print(),100)}</script>
  </body></html>`);
  w.document.close();
}
