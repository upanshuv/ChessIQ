export default function Placeholder({ title, stage, note }: { title: string; stage: number; note: string }) {
  return (
    <section className="panel">
      <h1>{title}</h1>
      <p><strong>Not built yet.</strong> This section is planned for Stage {stage}.</p>
      <p className="muted">{note}</p>
    </section>
  )
}
