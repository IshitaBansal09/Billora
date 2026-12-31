import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { getUserByMcpToken, type User } from "@/lib/auth";
import { query } from "@/lib/db";
import {
  createInvoice,
  displayStatus,
  getInvoice,
  listClients,
  listInvoices,
  markPaid,
  markSent,
  totals,
  updateInvoice,
  type InvoiceWithItems,
} from "@/lib/invoices";
import { formatINR } from "@/lib/format";

/**
 * Billora's MCP server.
 * Claude connects with the user's personal token, either in the path
 * (/api/mcp/<token>, for claude.ai and Claude Desktop) or as a header
 * (Authorization: Bearer <token>, for Claude Code).
 */

export const maxDuration = 30;

const lineItem = z.object({
  description: z.string().describe("What the work or product was, written professionally"),
  quantity: z.number().describe("Quantity, hours or units. Use 1 for a fixed-price item"),
  rate: z.number().describe("Price per unit in Indian rupees (INR), before tax"),
});

const invoiceFields = {
  client_name: z.string().describe("Client's name or company"),
  client_email: z.string().optional().describe("Client's email address"),
  client_address: z.string().optional().describe("Client's billing address"),
  client_gstin: z.string().optional().describe("Client's GSTIN, if they gave one"),
  items: z.array(lineItem).min(1).describe("Line items on the invoice"),
  tax_percent: z.number().optional().describe("GST or tax percent. Leave out to use the user's default"),
  discount: z.number().optional().describe("Flat discount in INR, taken off before tax"),
  issue_date: z.string().optional().describe("Issue date as YYYY-MM-DD. Defaults to today"),
  due_date: z.string().optional().describe("Due date as YYYY-MM-DD. Defaults to the user's payment terms"),
  notes: z.string().optional().describe("Notes or payment terms shown to the client"),
};

function describe(inv: InvoiceWithItems, origin: string) {
  const t = totals(inv);
  const lines = inv.items.map((it) => `  - ${it.description}: ${it.quantity} × ${formatINR(it.rate)}`).join("\n");
  return [
    `${inv.number} for ${inv.client_name || "(no client yet)"}: ${formatINR(t.total)} (status: ${displayStatus(inv)})`,
    `Issued ${inv.issue_date}, due ${inv.due_date}. Subtotal ${formatINR(t.subtotal)}` +
      (t.discount ? `, discount ${formatINR(t.discount)}` : "") +
      `, tax ${inv.tax_percent}% = ${formatINR(t.tax)}.`,
    lines,
    `Edit in Billora: ${origin}/invoices/${inv.id}`,
    `Client link (share this with the client): ${origin}/i/${inv.public_id}`,
  ].join("\n");
}

const text = (s: string) => ({ content: [{ type: "text" as const, text: s }] });
const notFound = (id: string) => ({ ...text(`No invoice found for "${id}". Use list_invoices to see invoice numbers.`), isError: true });

function buildServer(user: User, origin: string) {
  const server = new McpServer(
    { name: "billora", version: "1.0.0" },
    {
      instructions: [
        `You are connected to Billora, the invoicing app of ${user.business_name || "this user"}.`,
        "Turn whatever the user gives you (a sentence, an email thread, a timesheet, a photo of a bill) into clean line items with professional descriptions, then call create_invoice.",
        "Amounts are in Indian rupees. If the user didn't say a tax rate, leave tax_percent out so their default applies.",
        "If the client's name is missing, ask for it before creating the invoice.",
        "After creating or updating, give the user the edit link so they can review it in Billora. Invoices start as drafts; send_invoice gives the link to share with the client.",
      ].join(" "),
    },
  );

  server.registerTool(
    "create_invoice",
    {
      title: "Create invoice",
      description: "Create a new draft invoice in Billora. Returns the invoice number, total, and the links to edit and share it.",
      inputSchema: invoiceFields,
    },
    async (args) => {
      const inv = await createInvoice(user.id, args, "claude");
      return text(`Created draft invoice.\n${describe(inv, origin)}`);
    },
  );

  server.registerTool(
    "list_invoices",
    {
      title: "List invoices",
      description: "List the user's invoices with number, client, total and status. Use it to answer questions like 'what's unpaid?'.",
      inputSchema: {
        status: z
          .enum(["all", "draft", "sent", "viewed", "unpaid", "overdue", "paid"])
          .optional()
          .describe("Filter. 'unpaid' means sent, viewed or overdue"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ status = "all" }) => {
      const all = await listInvoices(user.id);
      const rows = all.filter((inv) => {
        const s = displayStatus(inv);
        if (status === "all") return true;
        if (status === "unpaid") return s === "sent" || s === "viewed" || s === "overdue";
        return s === status;
      });
      if (!rows.length) return text(status === "all" ? "No invoices yet." : `No ${status} invoices.`);
      const body = rows
        .map(
          (inv) =>
            `${inv.number} | ${inv.client_name || "(no client)"} | ${formatINR(inv.total)} | ${displayStatus(inv)} | due ${inv.due_date}` +
            (inv.client_email ? ` | ${inv.client_email}` : "") +
            ` | client link ${origin}/i/${inv.public_id}`,
        )
        .join("\n");
      return text(`${rows.length} invoice(s):\n${body}`);
    },
  );

  server.registerTool(
    "get_invoice",
    {
      title: "Get invoice",
      description: "Get the full details of one invoice, by invoice number (like INV-004) or id.",
      inputSchema: { invoice: z.string().describe("Invoice number or id") },
      annotations: { readOnlyHint: true },
    },
    async ({ invoice }) => {
      const inv = await getInvoice(user.id, invoice);
      return inv ? text(describe(inv, origin)) : notFound(invoice);
    },
  );

  server.registerTool(
    "update_invoice",
    {
      title: "Update invoice",
      description:
        "Change an existing invoice. Only the fields you pass are changed. If you pass items, they replace all line items, so include the existing ones you want to keep.",
      inputSchema: {
        invoice: z.string().describe("Invoice number or id"),
        ...Object.fromEntries(Object.entries(invoiceFields).map(([k, v]) => [k, v.optional()])),
      } as { invoice: z.ZodString } & { [K in keyof typeof invoiceFields]: z.ZodOptional<(typeof invoiceFields)[K]> },
    },
    async ({ invoice, ...changes }) => {
      const inv = await updateInvoice(user.id, invoice, changes, "claude");
      return inv ? text(`Updated.\n${describe(inv, origin)}`) : notFound(invoice);
    },
  );

  server.registerTool(
    "send_invoice",
    {
      title: "Send invoice",
      description: "Mark a draft invoice as sent and get the client link to share by email or WhatsApp.",
      inputSchema: { invoice: z.string().describe("Invoice number or id") },
    },
    async ({ invoice }) => {
      const inv = await markSent(user.id, invoice);
      return inv
        ? text(`${inv.number} is marked as sent. Share this link with the client: ${origin}/i/${inv.public_id}`)
        : notFound(invoice);
    },
  );

  server.registerTool(
    "mark_invoice_paid",
    {
      title: "Mark invoice paid",
      description: "Record that the client has paid an invoice.",
      inputSchema: { invoice: z.string().describe("Invoice number or id") },
    },
    async ({ invoice }) => {
      const inv = await markPaid(user.id, invoice, "claude");
      return inv ? text(`${inv.number} is marked as paid (${formatINR(totals(inv).total)}).`) : notFound(invoice);
    },
  );

  server.registerTool(
    "list_clients",
    {
      title: "List clients",
      description: "List clients the user has invoiced before, with their saved email, address and GSTIN, so you can reuse them.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const clients = await listClients(user.id);
      if (!clients.length) return text("No clients yet.");
      return text(
        clients
          .map((c) => [c.client_name, c.client_email, c.client_address, c.client_gstin && `GSTIN ${c.client_gstin}`, `${c.invoices} invoice(s)`].filter(Boolean).join(" | "))
          .join("\n"),
      );
    },
  );

  return server;
}

function tokenFrom(req: Request, segments?: string[]) {
  const header = req.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  if (segments?.[0]) return segments[0];
  return new URL(req.url).searchParams.get("token") ?? "";
}

function originOf(req: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

async function handle(req: Request, ctx: RouteContext<"/api/mcp/[[...token]]">) {
  const { token: segments } = await ctx.params;
  const user = await getUserByMcpToken(tokenFrom(req, segments));
  if (!user) {
    return Response.json(
      {
        jsonrpc: "2.0",
        error: { code: -32001, message: "Billora: missing or invalid connection token. Copy your link again from Billora's Connect page." },
        id: null,
      },
      { status: 401 },
    );
  }
  await query("UPDATE users SET last_mcp_call_at = now() WHERE id = $1", [user.id]);

  const server = buildServer(user, originOf(req));
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless: works on serverless hosting
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export async function POST(req: Request, ctx: RouteContext<"/api/mcp/[[...token]]">) {
  return handle(req, ctx);
}

export async function GET() {
  // No server-initiated stream in stateless mode.
  return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
