// Stripe webhook for "Waste Less. Spend Less."  (Supabase Edge Function, Deno)
//
// What it does:
//   • checks that the message really comes from Stripe (signature check),
//   • when a Payment Link is paid, writes one row to the `purchases` table,
//   • when a payment is fully refunded, marks that row as refunded.
// The website then adds the spins / unlocks the plan for the signed-in account.
//
// Settings it needs (Supabase -> Edge Functions -> Secrets, see SETUP.md):
//   STRIPE_WEBHOOK_SECRET   the "whsec_..." signing secret of this webhook in Stripe
//   PRODUCT_MAP             JSON that says which Payment Link is which product, for example
//                           {"plink_AAA":"pack5","plink_BBB":"pack15","plink_CCC":"pack40","plink_DDD":"coach","plink_EEE":"toolkit"}
//   SUPABASE_URL and SUPABASE_SECRET_KEYS are filled in by Supabase automatically
//   (the old SUPABASE_SERVICE_ROLE_KEY is still used as a fallback until Supabase retires it in 2027).
//
// Deploy with:  supabase functions deploy stripe-webhook --no-verify-jwt

const SPINS: Record<string, number> = { pack5: 5, pack15: 15, pack40: 40, coach: 0, toolkit: 0 };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Stripe signs "<timestamp>.<raw body>" with HMAC-SHA256 and sends it in the Stripe-Signature header.
async function validSignature(raw: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find((p) => p[0] === "t")?.[1];
  const sigs = parts.filter((p) => p[0] === "v1").map((p) => p[1]);
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // older than 5 minutes: refuse
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mine = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${raw}`)));
  return sigs.some((s) => s.length === mine.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ mine.charCodeAt(i)), 0) === 0);
}

// The database "master key". Supabase's new secret keys ("sb_secret_...") arrive in SUPABASE_SECRET_KEYS
// (a JSON list of named keys, the first one is called "default"). The old service_role key is only
// used as a fallback while a project still has it.
function adminKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const k = keys.default ?? Object.values(keys)[0];
    if (typeof k === "string" && k) return k;
  } catch { /* fall back to the old key */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

async function db(path: string, init: RequestInit): Promise<Response> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = adminKey();
  // New secret keys go in the "apikey" header only; the old JWT-style key also goes in Authorization.
  const auth: Record<string, string> = key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {};
  return await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, ...auth, "Content-Type": "application/json", ...(init.headers || {}) },
  });
}

async function recordPurchase(s: Record<string, any>): Promise<Response> {
  let map: Record<string, string> = {};
  try { map = JSON.parse(Deno.env.get("PRODUCT_MAP") || "{}"); } catch { /* handled below */ }
  const product = map[String(s.payment_link || "")];
  if (!product || !(product in SPINS)) {
    console.log("Unknown payment link, nothing recorded:", s.payment_link);
    return new Response("unknown payment link", { status: 200 }); // 200 so Stripe does not keep retrying a link we do not sell
  }
  const ref = String(s.client_reference_id || "");
  const row: Record<string, unknown> = {
    session_id: s.id,
    payment_intent: s.payment_intent || null,
    user_id: UUID.test(ref) ? ref : null,
    email: (s.customer_details?.email || s.customer_email || "").toLowerCase() || null,
    product,
    spins: SPINS[product],
    amount: s.amount_total ?? null,
    currency: s.currency ? String(s.currency).toUpperCase() : null,
    status: "paid",
  };
  const send = (r: Record<string, unknown>) =>
    db("purchases?on_conflict=session_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(r) });
  let res = await send(row);
  if (res.status === 409 && row.user_id) { // the account id does not exist (any more): keep the purchase, match it later by email
    row.user_id = null;
    res = await send(row);
  }
  if (!res.ok) {
    console.error("Could not save purchase:", res.status, await res.text());
    return new Response("database error", { status: 500 }); // 500 makes Stripe try again later
  }
  return new Response("ok", { status: 200 });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("not configured", { status: 500 });
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("stripe-signature") || "", secret))) {
    return new Response("bad signature", { status: 400 });
  }
  let ev: Record<string, any>;
  try { ev = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const obj = ev.data?.object || {};

  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    if (obj.payment_status !== "paid") return new Response("not paid yet", { status: 200 });
    return await recordPurchase(obj);
  }
  if (ev.type === "charge.refunded" && obj.refunded === true && obj.payment_intent) {
    const res = await db(`purchases?payment_intent=eq.${encodeURIComponent(obj.payment_intent)}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: "refunded" }),
    });
    if (!res.ok) return new Response("database error", { status: 500 });
    return new Response("ok", { status: 200 });
  }
  return new Response("ignored", { status: 200 });
});
