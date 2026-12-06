export function AccessHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return <div className="grid gap-2"><p className="text-xs font-extrabold uppercase tracking-[.12em] text-fidelia-brand">{eyebrow}</p><h1 className="text-[32px] font-bold leading-[1.05] tracking-[-1.3px] text-fidelia-ink">{title}</h1>{description && <p className="leading-snug text-fidelia-muted">{description}</p>}</div>
}
