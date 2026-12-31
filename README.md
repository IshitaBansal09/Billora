# Billora

Invoices written by your Claude, paid by your clients.

Billora is an invoicing app with **no AI inside**. Your Claude (Desktop, claude.ai or Claude Code) connects to it over MCP, writes the invoice, and sends it into Billora. Billora stores it, lets you edit it, gives your client a link to view and pay it by UPI, and tracks Draft → Sent → Viewed → Paid.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign up. With no `DATABASE_URL`, an embedded Postgres (PGlite) is created in `./.data`, so there's nothing else to set up.

## Environment variables

| Variable | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | In production | Postgres connection string (Neon, Supabase…). Tables are created automatically on first request. |
| `SESSION_SECRET` | In production | Long random string used to sign login cookies. |
| `APP_URL` | Optional | Public address, e.g. `https://billora.vercel.app`. Used in links. Detected from the request if unset. |

## Deploy to Vercel

1. Create a free Postgres database on [Neon](https://neon.tech) and copy its connection string.
2. Push this folder to GitHub and import it in Vercel.
3. Add `DATABASE_URL` and `SESSION_SECRET` in Vercel → Project → Settings → Environment Variables.
4. Deploy.

## Connect Claude

Each user gets a private token, shown on the **Connect to Claude** page.

**Claude Desktop / claude.ai**: Settings → Connectors → Add custom connector → paste
`https://YOUR-APP/api/mcp/<token>`

**Claude Code**:

```bash
claude mcp add --transport http --scope user billora https://YOUR-APP/api/mcp --header "Authorization: Bearer <token>"
```

## MCP tools

| Tool | What it does |
|---|---|
| `create_invoice` | Create a draft invoice from client details and line items |
| `list_invoices` | List invoices, filtered by status (draft, unpaid, overdue, paid…) |
| `get_invoice` | Full details of one invoice |
| `update_invoice` | Change client details, items, tax, dates or notes |
| `send_invoice` | Mark as sent and get the client link |
| `mark_invoice_paid` | Record a payment |
| `list_clients` | Past clients, so Claude can reuse their details |

## How it's built

- Next.js (App Router) on Vercel. Pages, API and the MCP server are one deployment.
- MCP server: `src/app/api/mcp/[[...token]]/route.ts`, using the official `@modelcontextprotocol/sdk` in stateless Streamable HTTP mode.
- Data: `src/lib/db.ts` (Postgres or PGlite) and `src/lib/invoices.ts` (invoice logic shared by the UI and MCP).
- Payments: UPI QR codes built from the user's UPI ID (`upi://pay?...`). No payment gateway and no fees.
