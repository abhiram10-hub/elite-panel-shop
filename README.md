# ELITE PANEL SHOP — V3 starter

This version adds an owner dashboard UI and server-side owner controls for:
- Create and disable reseller/customer accounts
- Add/update product prices for customer and reseller tiers
- Turn products on/off
- Check the TM Panel provider dashboard through a server-side API wrapper

## Setup
1. Install Node.js 20+ and PostgreSQL.
2. Create a PostgreSQL database and run `db/schema.sql`.
3. Copy `.env.example` to `.env`; set DATABASE_URL and a long SESSION_SECRET.
4. Set OWNER_EMAIL and OWNER_PASSWORD (12+ characters), and optionally TM_API_URL/TM_API_KEY.
5. Run `npm install`
6. Run `npm run create-owner`
7. Run `npm start`, then open `http://localhost:3000`.

## Important
- Never put the TM API key in browser JavaScript or share it in chat.
- The provider API documentation supplied so far is incomplete. Verify response formats and plan IDs with the provider before enabling purchases.
- This is a development starter, not production-ready. Before public launch, configure HTTPS, a persistent session store, rate limiting, CSRF protection, audit logs, backups, and proper secret management.
- Payment gateway and real customer/reseller checkout are intentionally not enabled yet.
- Key generation is not exposed to the shop until provider request/response behavior and pricing rules are confirmed.
