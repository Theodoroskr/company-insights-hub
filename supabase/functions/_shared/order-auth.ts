// Shared caller authorization for order-related edge functions.
// Allowed: backend/service-role calls, staff with edit rights on the given
// section, the signed-in order owner, or (guest checkout) a caller who presents
// the guest order's private access key. Knowing an order id proves nothing.
// deno-lint-ignore-file no-explicit-any

const PAID = ["paid", "processing", "completed", "fulfilled"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OrderAuth =
  | { ok: true; service: boolean; staff: boolean; userId: string | null }
  | { ok: false; status: number; error: string };

export function bearer(req: Request): string {
  return (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
}

export function isServiceCall(req: Request): boolean {
  const t = bearer(req);
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  return !!t && !!key && t === key;
}

export async function getCallerUser(req: Request, admin: any): Promise<string | null> {
  const t = bearer(req);
  if (!t || t === Deno.env.get("SUPABASE_ANON_KEY") || isServiceCall(req)) return null;
  const { data } = await admin.auth.getUser(t);
  return data?.user?.id ?? null;
}

export async function isStaffFor(admin: any, userId: string, section: string): Promise<boolean> {
  const { data } = await admin.rpc("has_permission", { _user_id: userId, _section: section, _need_edit: true });
  return data === true;
}

export async function authorizeOrder(
  req: Request,
  admin: any,
  orderId: string | null | undefined,
  opts: { requirePaid?: boolean; requirePending?: boolean; section?: string; guestToken?: unknown } = {},
): Promise<OrderAuth> {
  if (isServiceCall(req)) return { ok: true, service: true, staff: false, userId: null };
  if (!orderId) return { ok: false, status: 404, error: "Order not found" };

  const { data: order } = await admin
    .from("orders").select("id, user_id, status, access_token").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, status: 404, error: "Order not found" };

  const uid = await getCallerUser(req, admin);
  if (uid && (await isStaffFor(admin, uid, opts.section ?? "fulfillment"))) {
    return { ok: true, service: false, staff: true, userId: uid };
  }

  let owner = false;
  if (uid) owner = order.user_id === uid;
  else if (!order.user_id) {
    const token = typeof opts.guestToken === "string" && UUID_RE.test(opts.guestToken) ? opts.guestToken.toLowerCase() : "";
    owner = !!token && !!order.access_token && token === String(order.access_token).toLowerCase();
  }
  if (!owner) return { ok: false, status: uid ? 403 : 401, error: uid ? "Forbidden" : "Unauthorized" };

  if (opts.requirePaid && !PAID.includes(order.status ?? "")) {
    return { ok: false, status: 402, error: "Order is not paid" };
  }
  if (opts.requirePending && order.status !== "pending") {
    return { ok: false, status: 409, error: "Order already processed" };
  }
  return { ok: true, service: false, staff: false, userId: uid };
}

const DELIVERED = ["completed", "fulfilled", "delivered"];
const SCREEN_ONLY = ["company-aml-screening", "aml-screening-with-directors"];
const ACCESS_DAYS = 30;

/** True when the user holds a delivered report for one of these companies whose access window is still open. */
export async function hasReportAccess(admin: any, userId: string, companyIds: string[]): Promise<boolean> {
  if (!userId || !companyIds.length) return false;
  const { data } = await admin
    .from("order_items")
    .select("created_at, products:product_id(slug), orders!inner(user_id), generated_reports(download_expires_at)")
    .in("company_id", companyIds)
    .eq("orders.user_id", userId)
    .in("fulfillment_status", DELIVERED);
  const now = Date.now();
  return (data ?? []).some((row: any) => {
    if (SCREEN_ONLY.includes(row.products?.slug ?? "")) return false;
    const expiries = (row.generated_reports ?? []).map((r: any) => r.download_expires_at).filter(Boolean).sort();
    const until = expiries.length
      ? new Date(expiries[expiries.length - 1]).getTime()
      : new Date(row.created_at).getTime() + ACCESS_DAYS * 86400000;
    return until > now;
  });
}
