import { useState } from "react";

type Page = "home" | "about" | "blog" | "contact";

const pages: { id: Page; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "blog", label: "Blog" },
  { id: "contact", label: "Contact" },
];

const posts = [
  { title: "Designing content-first sites", date: "Jun 12, 2026", excerpt: "Structure pages around narrative, not components." },
  { title: "Shipping with AI pair builders", date: "May 28, 2026", excerpt: "How teams iterate on marketing sites in hours." },
];

export default function App() {
  const [page, setPage] = useState<Page>("home");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <span className="font-semibold tracking-tight">Studio North</span>
          <nav className="flex gap-4 text-sm">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPage(p.id)}
                className={page === p.id ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground"}
              >
                {p.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        {page === "home" && (
          <section className="space-y-4">
            <h1 className="text-3xl font-bold tracking-tight">We craft thoughtful digital experiences</h1>
            <p className="max-w-2xl text-muted-foreground">
              A multi-page website starter with home, about, blog, and contact sections ready for AI customization.
            </p>
          </section>
        )}

        {page === "about" && (
          <section className="space-y-4">
            <h1 className="text-2xl font-semibold">About us</h1>
            <p className="text-muted-foreground">
              We are a small studio helping brands tell clearer stories on the web. Replace this copy with your mission, team, and timeline.
            </p>
          </section>
        )}

        {page === "blog" && (
          <section className="space-y-6">
            <h1 className="text-2xl font-semibold">Blog</h1>
            <div className="grid gap-4">
              {posts.map((post) => (
                <article key={post.title} className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs text-muted-foreground">{post.date}</p>
                  <h2 className="mt-1 text-lg font-medium">{post.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{post.excerpt}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {page === "contact" && (
          <section className="max-w-md space-y-4">
            <h1 className="text-2xl font-semibold">Contact</h1>
            <input className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" placeholder="Your email" />
            <textarea className="min-h-28 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" placeholder="Message" />
            <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              Send message
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
