import { useState } from "react";

const nav = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Users" },
  { id: "orders", label: "Orders" },
  { id: "settings", label: "Settings" },
];

const rows = [
  { id: "U-1001", name: "Alice Chen", role: "Admin", status: "Active" },
  { id: "U-1002", name: "Bob Liu", role: "Editor", status: "Active" },
  { id: "U-1003", name: "Carol Wu", role: "Viewer", status: "Invited" },
];

export default function App() {
  const [active, setActive] = useState("users");

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-56 shrink-0 border-r border-border bg-card p-4 md:block">
        <p className="mb-6 text-sm font-semibold tracking-tight">Admin Console</p>
        <nav className="space-y-1">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              className={`block w-full rounded-md px-3 py-2 text-left text-sm ${
                active === item.id ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold capitalize">{active}</h1>
            <p className="text-sm text-muted-foreground">Manage records, permissions, and settings</p>
          </div>
          <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            New record
          </button>
        </header>

        <main className="flex-1 space-y-6 p-6">
          {active === "settings" ? (
            <form className="max-w-lg space-y-4 rounded-xl border border-border bg-card p-6">
              <div>
                <label className="text-sm font-medium">Workspace name</label>
                <input className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" defaultValue="Acme Ops" />
              </div>
              <div>
                <label className="text-sm font-medium">Support email</label>
                <input className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" defaultValue="ops@acme.dev" />
              </div>
              <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                Save changes
              </button>
            </form>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 font-mono text-xs">{row.id}</td>
                      <td className="px-4 py-3">{row.name}</td>
                      <td className="px-4 py-3">{row.role}</td>
                      <td className="px-4 py-3">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
