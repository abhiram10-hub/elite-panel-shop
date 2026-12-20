const base = process.env.TM_API_URL || "https://tmpanel.shop/api.php";
async function call(action, method = "GET", body = undefined) {
  if (!process.env.TM_API_KEY) throw new Error("TM_API_KEY is not configured");
  const url = new URL(base);
  if (method === "GET") url.searchParams.set("action", action);
  const res = await fetch(url, {
    method,
    headers: { "Authorization": `Bearer ${process.env.TM_API_KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify({ action, ...body }) : undefined
  });
  const raw = await res.text();
  let data; try { data = JSON.parse(raw); } catch { data = { raw }; }
  if (!res.ok) throw new Error(`Provider returned HTTP ${res.status}`);
  return data;
}
export const provider = {
  plans: () => call("plans"),
  dashboard: () => call("dashboard"),
  keys: () => call("my_keys"),
  transactions: () => call("transactions"),
  usage: () => call("usage_daily"),
  generateKey: (plan_id, quantity = 1) => call("generate_key", "POST", { plan_id, quantity })
};
