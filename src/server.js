import "dotenv/config";
import express from "express";
import session from "express-session";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";
import { provider } from "./tmpanel.js";
import { readFile } from "node:fs/promises";

const app = express();
app.set("trust proxy", 1);
app.use(express.json());
app.use(express.static("public"));
app.use(session({ secret: process.env.SESSION_SECRET || "dev-only-change-me", resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" } }));

const auth = (req,res,next) => req.session.user ? next() : res.status(401).json({error:"Login required"});
const role = (...roles) => (req,res,next) => req.session.user && roles.includes(req.session.user.role) ? next() : res.status(403).json({error:"Not allowed"});
const safeUser = u => ({id:u.id,email:u.email,role:u.role,active:u.active});

app.post("/api/register", async (req,res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@") || password.length < 8) return res.status(400).json({error:"Enter a valid email and password (8+ characters)."});
  try {
    const hash = await bcrypt.hash(password, 12);
    const {rows} = await pool.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'customer') RETURNING id,email,role,active", [email,hash]);
    req.session.user = safeUser(rows[0]); res.json({user:safeUser(rows[0])});
  } catch { res.status(409).json({error:"That email may already be registered."}); }
});
app.post("/api/login", async (req,res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const {rows} = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
  const u = rows[0];
  if (!u || !u.active || !(await bcrypt.compare(String(req.body.password || ""),u.password_hash))) return res.status(401).json({error:"Invalid login."});
  req.session.user = safeUser(u); res.json({user:safeUser(u)});
});
app.post("/api/logout", (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get("/api/me", auth, (req,res) => res.json({user:req.session.user}));

app.post("/api/owner/resellers", auth, role("owner"), async (req,res) => {
  const email=String(req.body.email||"").trim().toLowerCase(), password=String(req.body.password||"");
  if (!email.includes("@") || password.length < 8) return res.status(400).json({error:"Valid email and password (8+ characters) required."});
  try {
    const hash=await bcrypt.hash(password,12);
    const {rows}=await pool.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'reseller') RETURNING id,email,role,active,created_at",[email,hash]);
    res.json({user:rows[0]});
  } catch { res.status(409).json({error:"Email already exists."}); }
});
app.get("/api/owner/users", auth, role("owner"), async (_req,res) => {
  const {rows}=await pool.query("SELECT id,email,role,active,created_at FROM users ORDER BY created_at DESC");
  res.json({users:rows});
});
app.patch("/api/owner/users/:id", auth, role("owner"), async (req,res) => {
  const active=!!req.body.active;
  const {rows}=await pool.query("UPDATE users SET active=$1 WHERE id=$2 AND role<>'owner' RETURNING id,email,role,active",[active,req.params.id]);
  if (!rows[0]) return res.status(404).json({error:"Account not found."});
  res.json({user:rows[0]});
});
app.get("/api/owner/products", auth, role("owner"), async (_req,res) => {
  const {rows}=await pool.query("SELECT * FROM products ORDER BY id DESC"); res.json({products:rows});
});
app.post("/api/owner/products", auth, role("owner"), async (req,res) => {
  const {provider_plan_id,name,duration,provider_price,customer_price,reseller_price}=req.body;
  if (!name || Number(customer_price)<0 || Number(reseller_price)<0) return res.status(400).json({error:"Product name and valid prices required."});
  const {rows}=await pool.query(`INSERT INTO products(provider_plan_id,name,duration,provider_price,customer_price,reseller_price)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(provider_plan_id) DO UPDATE SET name=EXCLUDED.name,duration=EXCLUDED.duration,provider_price=EXCLUDED.provider_price,customer_price=EXCLUDED.customer_price,reseller_price=EXCLUDED.reseller_price,updated_at=NOW() RETURNING *`,
    [provider_plan_id||null,name,duration||null,provider_price||0,customer_price,reseller_price]);
  res.json({product:rows[0]});
});
app.patch("/api/owner/products/:id", auth, role("owner"), async (req,res) => {
  const {rows}=await pool.query("UPDATE products SET enabled=$1,customer_price=COALESCE($2,customer_price),reseller_price=COALESCE($3,reseller_price),updated_at=NOW() WHERE id=$4 RETURNING *",
    [!!req.body.enabled,req.body.customer_price ?? null,req.body.reseller_price ?? null,req.params.id]);
  if (!rows[0]) return res.status(404).json({error:"Product not found."}); res.json({product:rows[0]});
});
app.get("/api/products", async (_req,res) => { const {rows}=await pool.query("SELECT id,name,duration,customer_price,reseller_price FROM products WHERE enabled=true ORDER BY name"); res.json({products:rows}); });
app.get("/api/owner/provider/:action", auth, role("owner"), async (req,res) => {
  try {
    const actions={dashboard:provider.dashboard,plans:provider.plans,keys:provider.keys,transactions:provider.transactions,usage:provider.usage};
    if (!actions[req.params.action]) return res.status(404).json({error:"Unknown provider action"});
    res.json(await actions[req.params.action]());
  } catch(e) { res.status(502).json({error:e.message}); }
});
app.get("/api/history", auth, async (req,res) => {
  const {rows}=await pool.query("SELECT o.id,p.name,o.quantity,o.total,o.status,o.created_at FROM orders o LEFT JOIN products p ON p.id=o.product_id WHERE o.user_id=$1 ORDER BY o.created_at DESC",[req.session.user.id]);
  res.json({orders:rows});
});
app.get("/api/health", (_req,res)=>res.json({ok:true}));
async function startServer() {
  try {
    // Automatically create database tables
    const schema = await readFile(
      new URL("../db/schema.sql", import.meta.url),
      "utf8"
    );
    await pool.query(schema);
    console.log("Database tables initialized.");

    // Automatically create the first owner
    const email = String(process.env.OWNER_EMAIL || "")
      .trim()
      .toLowerCase();
    const password = String(process.env.OWNER_PASSWORD || "");

    if (!email.includes("@") || password.length < 8) {
      throw new Error("Valid OWNER_EMAIL and OWNER_PASSWORD are required.");
    }

    const hash = await bcrypt.hash(password, 12);

    await pool.query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ($1, $2, 'owner')
       ON CONFLICT (email) DO NOTHING`,
      [email, hash]
    );

    const result = await pool.query(
      "SELECT role FROM users WHERE email=$1",
      [email]
    );

    if (result.rows[0]?.role !== "owner") {
      throw new Error("OWNER_EMAIL already belongs to a non-owner account.");
    }

    console.log("Owner account initialized.");

    app.listen(process.env.PORT || 3000, () => {
      console.log("ELITE PANEL SHOP is running.");
    });

  } catch (error) {
    console.error("Startup failed:", error);
    process.exit(1);
  }
}

startServer();
