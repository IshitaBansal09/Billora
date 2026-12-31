import { Wordmark } from "@/components/ui";

export function AuthShell({ title, lede, children }: { title: string; lede: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center px-5 py-10">
      <div className="w-full max-w-[420px]">
        <Wordmark />
        <div className="sheet sheet-duplicate mt-8 p-7 sm:p-9">
          <h1 className="type-wide text-[28px] font-extrabold leading-tight">{title}</h1>
          <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{lede}</p>
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </div>
  );
}
