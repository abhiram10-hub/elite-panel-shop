import "dotenv/config";
import bcrypt from "bcryptjs";
import { pool } from "../src/db.js";
const email=process.env.OWNER_EMAIL, password=process.env.OWNER_PASSWORD;
if (!email || !password || password.length < 12) { console.error("Set OWNER_EMAIL and OWNER_PASSWORD (12+ characters) in .env"); process.exit(1); }
const hash=await bcrypt.hash(password,12);
await pool.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'owner') ON CONFLICT(email) DO NOTHING",[email.toLowerCase(),hash]);
console.log("Owner account provisioned. If it already existed, it was not overwritten.");
await pool.end();
