"use client";

import { useId, useState } from "react";
import { CopyButton } from "@/components/CopyButton";

type Props = { url: string; serverUrl: string; token: string; signedIn: boolean; samplePrompt: string };

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="relative grid grid-cols-[36px_1fr] gap-4 pb-8 last:pb-0">
      <span aria-hidden className="absolute left-[17px] top-9 bottom-1 w-px bg-rule [li:last-child>&]:hidden" />
      <span className="type-wide figures flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-sheet text-[15px] font-extrabold">
        {n}
      </span>
      <div className="pt-1">
        <h3 className="text-[17px] font-bold leading-snug">{title}</h3>
        <div className="mt-2 text-[15px] leading-relaxed text-muted">{children}</div>
      </div>
    </li>
  );
}

function CodeLine({ value, wrap = false, copyLabel = "Copy" }: { value: string; wrap?: boolean; copyLabel?: string }) {
  return (
    <div className="mt-3 flex items-start gap-3 rounded-[4px] bg-ink px-4 py-3">
      <code className={`figures flex-1 text-[13.5px] leading-relaxed text-white ${wrap ? "break-all" : "overflow-x-auto whitespace-nowrap"}`}>
        {value}
      </code>
      <CopyButton value={value} variant="dark" label={copyLabel} />
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-ink">{children}</span>;
}

export function ConnectTabs({ url, serverUrl, token, signedIn, samplePrompt }: Props) {
  const [tab, setTab] = useState<"desktop" | "code">("desktop");
  const id = useId();
  const command = `claude mcp add --transport http --scope user billora ${serverUrl} --header "Authorization: Bearer ${token}"`;

  const tabs = [
    { key: "desktop" as const, label: "Claude Desktop or claude.ai", hint: "The app or the website" },
    { key: "code" as const, label: "Claude Code", hint: "In your terminal" },
  ];

  return (
    <div>
      <div role="tablist" aria-label="Which Claude do you use?" className="grid gap-2 sm:grid-cols-2">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              id={`${id}-${t.key}`}
              aria-selected={active}
              aria-controls={`${id}-${t.key}-panel`}
              onClick={() => setTab(t.key)}
              className={`rounded-[4px] border-2 px-4 py-3 text-left ${
                active ? "border-carbon bg-sheet" : "border-transparent bg-ink/[0.04] hover:bg-ink/[0.07]"
              }`}
            >
              <span className={`block text-[16px] font-bold ${active ? "text-ink" : "text-muted"}`}>{t.label}</span>
              <span className="block text-[13.5px] text-faint">{t.hint}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {tab === "desktop" ? (
          <div role="tabpanel" id={`${id}-desktop-panel`} aria-labelledby={`${id}-desktop`}>
            <ol>
              <Step n={1} title="Copy your connector link">
                {signedIn ? "This link is private to your account. Anyone who has it can create invoices for you, so don't share it." : "Sign up to get your personal link. It will appear here."}
                <CodeLine value={url} wrap copyLabel="Copy link" />
              </Step>
              <Step n={2} title="Open Connectors in Claude">
                In Claude, click your name in the bottom-left corner, then <Kbd>Settings</Kbd> and <Kbd>Connectors</Kbd>.
                <div className="mt-3">
                  <a href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-carbon underline underline-offset-4">
                    Open claude.ai connector settings
                    <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M7 17L17 7M9 7h8v8" />
                    </svg>
                  </a>
                </div>
              </Step>
              <Step n={3} title="Add Billora as a custom connector">
                Click <Kbd>Add custom connector</Kbd>. Type <Kbd>Billora</Kbd> as the name, paste your link into the URL box, and click{" "}
                <Kbd>Add</Kbd>. Leave the advanced OAuth settings empty.
              </Step>
              <Step n={4} title="Turn it on in a chat">
                Start a new chat, click the <Kbd>+</Kbd> button under the message box, and check that Billora is switched on.
              </Step>
              <Step n={5} title="Ask Claude for an invoice">
                Paste this prompt. The first time, Claude asks to use Billora: choose <Kbd>Always allow</Kbd>.
                <CodeLine value={samplePrompt} wrap />
              </Step>
            </ol>
            <div className="mt-8 grid gap-3 text-[14px] leading-relaxed text-muted sm:grid-cols-2">
              <p className="rounded-[4px] bg-ink/[0.04] p-4">
                <span className="font-semibold text-ink">On your phone?</span> Add Billora once on desktop or the website. It appears in the Claude mobile app by itself.
              </p>
              <p className="rounded-[4px] bg-ink/[0.04] p-4">
                <span className="font-semibold text-ink">On a Team or Enterprise plan?</span> An owner adds the connector in your organization&apos;s settings first. Then each person connects it.
              </p>
            </div>
          </div>
        ) : (
          <div role="tabpanel" id={`${id}-code-panel`} aria-labelledby={`${id}-code`}>
            <ol>
              <Step n={1} title="Paste this command in your terminal">
                {signedIn ? "Your private token is already filled in." : "Sign up to get the command with your personal token."} <Kbd>--scope user</Kbd> makes Billora work in every project, not just the current folder.
                <CodeLine value={command} copyLabel="Copy command" />
              </Step>
              <Step n={2} title="Check that it's connected">
                Run <Kbd>claude mcp list</Kbd>. Billora should show as connected. Inside Claude Code, you can also type <Kbd>/mcp</Kbd>.
                <CodeLine value="claude mcp list" />
              </Step>
              <Step n={3} title="Ask Claude for an invoice">
                Start <Kbd>claude</Kbd> and paste this prompt:
                <CodeLine value={samplePrompt} wrap />
              </Step>
            </ol>
            <p className="mt-8 rounded-[4px] bg-ink/[0.04] p-4 text-[14px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">To remove Billora later,</span> run{" "}
              <code className="figures rounded bg-sheet px-1.5 py-0.5 text-ink">claude mcp remove billora --scope user</code>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
