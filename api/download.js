// Payment signature verify karta hai. Sahi hone par hi final clean resume deta hai.
const crypto = require("crypto");
const PDFDocument = require("pdfkit");

const esc = s => String(s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const lines = s => String(s || "").split("\n").map(l => l.trim()).filter(Boolean)
  .map(l => /^[-•*]/.test(l) ? `<li>${esc(l.replace(/^[-•*]\s*/, ""))}</li>` : `<p class="r">${esc(l)}</p>`)
  .join("").replace(/(<li>[\s\S]*?<\/li>)+/g, m => `<ul>${m}</ul>`);
const sec = (h, b) => b.trim() ? `<h2>${h}</h2>${b}` : "";


// ATS-friendly text PDF (selectable text, single column)
function makePdf(v) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: (v("name") || "Resume") + " - Resume" } });
    const chunks = []; doc.on("data", c => chunks.push(c)); doc.on("end", () => resolve(Buffer.concat(chunks)));
    const W = doc.page.width - 100;
    doc.font("Helvetica-Bold").fontSize(20).text(v("name"), { align: "center" });
    if (v("title")) doc.font("Helvetica").fontSize(11).text(v("title"), { align: "center" });
    const contact = [v("email"), v("phone"), v("loc"), v("links")].filter(Boolean).join(" | ");
    if (contact) doc.font("Helvetica").fontSize(9.5).text(contact, { align: "center" });
    const head = h => { doc.moveDown(0.8); doc.font("Helvetica-Bold").fontSize(12).text(h);
      const y = doc.y + 1; doc.moveTo(50, y).lineTo(50 + W, y).lineWidth(0.7).stroke(); doc.moveDown(0.3); };
    const para = t => { if (t.trim()) { doc.font("Helvetica").fontSize(10.5).text(t.trim(), { width: W }); } };
    const block = t => {
      let list = [];
      const flush = () => { if (list.length) { doc.font("Helvetica").fontSize(10.5).list(list, { bulletRadius: 1.5, textIndent: 12, bulletIndent: 8, width: W }); list = []; } };
      for (const l of String(t || "").split("\n").map(x => x.trim()).filter(Boolean)) {
        if (/^[-•*]/.test(l)) list.push(l.replace(/^[-•*]\s*/, ""));
        else { flush(); doc.moveDown(0.3); doc.font("Helvetica-Bold").fontSize(10.5).text(l, { width: W }); }
      }
      flush();
    };
    if (v("summary").trim()) { head("PROFESSIONAL SUMMARY"); para(v("summary")); }
    if (v("skills").trim()) { head("SKILLS"); para(v("skills")); }
    if (v("exp").trim()) { head("WORK EXPERIENCE"); block(v("exp")); }
    if (v("proj").trim()) { head("PROJECTS"); block(v("proj")); }
    if (v("edu").trim()) { head("EDUCATION"); block(v("edu")); }
    if (v("cert").trim()) { head("CERTIFICATIONS & ACHIEVEMENTS"); block(v("cert")); }
    doc.end();
  });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const { order_id, payment_id, signature, data } = req.body || {};
  if (!order_id || !payment_id || !signature || !data) return res.status(400).json({ error: "bad_request" });
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(order_id + "|" + payment_id).digest("hex");
  const ok = expected.length === signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  if (!ok) return res.status(402).json({ error: "payment_not_verified" });
  const v = k => data[k] || "";
  const contact = [v("email"), v("phone"), v("loc"), v("links")].filter(Boolean).map(esc).join(" | ");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(v("name"))} - Resume</title>
<style>body{font:11pt/1.4 Arial,Helvetica,sans-serif;color:#000;max-width:720px;margin:24px auto}
h1{font-size:20pt;margin:0;text-align:center}.c{text-align:center;font-size:10pt}
h2{font-size:13pt;border-bottom:1px solid #000;margin:14px 0 6px;padding-bottom:2px}
ul{margin:2px 0 4px 18px;padding:0}li{margin:2px 0}p{margin:0}p.r{margin:6px 0 2px;font-weight:bold}
@media print{body{margin:0}}</style></head><body>
<h1>${esc(v("name"))}</h1><div class="c">${esc(v("title"))}</div><div class="c">${contact}</div>
${sec("PROFESSIONAL SUMMARY", `<p>${esc(v("summary"))}</p>`)}${sec("SKILLS", `<p>${esc(v("skills"))}</p>`)}
${sec("WORK EXPERIENCE", lines(v("exp")))}${sec("PROJECTS", lines(v("proj")))}
${sec("EDUCATION", lines(v("edu")))}${sec("CERTIFICATIONS &amp; ACHIEVEMENTS", lines(v("cert")))}
</body></html>`;
  const pdf = (await makePdf(v)).toString("base64");
  res.json({ pdf, html });
};
// Payment signature verify karta hai. Sahi hone par hi final clean resume deta hai.
const crypto = require("crypto");
const esc = s => String(s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const lines = s => String(s || "").split("\n").map(l => l.trim()).filter(Boolean)
  .map(l => /^[-•*]/.test(l) ? `<li>${esc(l.replace(/^[-•*]\s*/, ""))}</li>` : `<p class="r">${esc(l)}</p>`)
  .join("").replace(/(<li>[\s\S]*?<\/li>)+/g, m => `<ul>${m}</ul>`);
const sec = (h, b) => b.trim() ? `<h2>${h}</h2>${b}` : "";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const { order_id, payment_id, signature, data } = req.body || {};
  if (!order_id || !payment_id || !signature || !data) return res.status(400).json({ error: "bad_request" });
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(order_id + "|" + payment_id).digest("hex");
  const ok = expected.length === signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  if (!ok) return res.status(402).json({ error: "payment_not_verified" });
  const v = k => data[k] || "";
  const contact = [v("email"), v("phone"), v("loc"), v("links")].filter(Boolean).map(esc).join(" | ");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(v("name"))} - Resume</title>
<style>body{font:11pt/1.4 Arial,Helvetica,sans-serif;color:#000;max-width:720px;margin:24px auto}
h1{font-size:20pt;margin:0;text-align:center}.c{text-align:center;font-size:10pt}
h2{font-size:13pt;border-bottom:1px solid #000;margin:14px 0 6px;padding-bottom:2px}
ul{margin:2px 0 4px 18px;padding:0}li{margin:2px 0}p{margin:0}p.r{margin:6px 0 2px;font-weight:bold}
@media print{body{margin:0}}</style></head><body>
<h1>${esc(v("name"))}</h1><div class="c">${esc(v("title"))}</div><div class="c">${contact}</div>
${sec("PROFESSIONAL SUMMARY", `<p>${esc(v("summary"))}</p>`)}${sec("SKILLS", `<p>${esc(v("skills"))}</p>`)}
${sec("WORK EXPERIENCE", lines(v("exp")))}${sec("PROJECTS", lines(v("proj")))}
${sec("EDUCATION", lines(v("edu")))}${sec("CERTIFICATIONS &amp; ACHIEVEMENTS", lines(v("cert")))}
</body></html>`;
  res.json({ html });
};
