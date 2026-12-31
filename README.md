# Billora

Invoices written by your Claude, paid by your clients.

Billora is an invoicing app with **no AI inside**. Your Claude (Desktop, claude.ai or Claude Code) connects to it over MCP, writes the invoice, and sends it into Billora. Billora stores it, lets you edit it, gives your client a link to view and pay it by UPI, and tracks Draft → Sent → Viewed → Paid.

## Run it locally

1. Create a free MongoDB Atlas cluster (or use an existing one) and copy its connection string.
2. Create `.env.local` in this folder:

   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=billora
   ```

3. Start it:

   ```bash
   npm install
   npm run dev
   ```

Open http://localhost:3000 and sign up. Collections and indexes are created automatically.

## Environment variables

| Variable | Needed | What it does |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. |
| `MONGODB_DB` | Optional | Database name. Defaults to `billora`. |
| `SESSION_SECRET` | In production | Long random string used to sign login cookies. |
| `APP_URL` | Optional | Public address, e.g. `https://billora.vercel.app`. Used in links. Detected from the request if unset. |

## Deploy

In MongoDB Atlas, go to **Network Access** and allow `0.0.0.0/0`, because Vercel and Render don't have fixed IP addresses.

**Vercel** (recommended): import the GitHub repo, add `MONGODB_URI`, `MONGODB_DB` and `SESSION_SECRET` as environment variables, then deploy.

**Render**: create a Web Service from the repo. Build command `npm install && npm run build`, start command `npm start`, same environment variables. The free plan sleeps after 15 minutes idle, so the first visit after that is slow.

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

- Next.js (App Router). Pages, API and the MCP server are one deployment.
- MCP server: `src/app/api/mcp/[[...token]]/route.ts`, using the official `@modelcontextprotocol/sdk` in stateless Streamable HTTP mode.
- Data: `src/lib/db.ts` (MongoDB) and `src/lib/invoices.ts` (invoice logic shared by the UI and MCP). Each invoice is one document with its line items and history embedded.
- Payments: UPI QR codes built from the user's UPI ID (`upi://pay?...`). No payment gateway and no fees.
