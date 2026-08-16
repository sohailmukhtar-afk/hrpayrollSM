export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-3xl bg-slate-100 px-4 py-8 print:bg-white print:p-0">{children}</div>;
}
