const features = [
  { title: "Ship faster", desc: "Go from idea to live site in minutes with AI-assisted iteration." },
  { title: "Look polished", desc: "Modern layout, typography, and responsive sections out of the box." },
  { title: "Convert visitors", desc: "Clear CTAs and social proof blocks designed to drive sign-ups." },
];

export default function App() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold tracking-tight">NovaLaunch</span>
          <nav className="hidden gap-6 text-sm text-muted-foreground sm:flex">
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#cta">Contact</a>
          </nav>
          <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Get started
          </button>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-6 py-20 text-center">
          <p className="mb-3 text-sm font-medium text-violet-600">Launch your next product</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Build beautiful landing pages with AI
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Describe your product, iterate in chat, and publish a marketing site your customers will love.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button type="button" className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground">
              Start free trial
            </button>
            <button type="button" className="rounded-md border border-border px-6 py-3 text-sm font-medium">
              View demo
            </button>
          </div>
        </section>

        <section id="features" className="border-t border-border/60 bg-muted/30 py-16">
          <div className="mx-auto grid max-w-5xl gap-6 px-6 sm:grid-cols-3">
            {features.map((f) => (
              <article key={f.title} className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
                <h2 className="text-base font-semibold">{f.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="cta" className="mx-auto max-w-5xl px-6 py-20 text-center">
          <h2 className="text-2xl font-semibold">Ready to launch?</h2>
          <p className="mt-2 text-muted-foreground">Join teams shipping landing pages 10× faster.</p>
          <button type="button" className="mt-6 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground">
            Create your page
          </button>
        </section>
      </main>
    </div>
  );
}
