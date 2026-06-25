package visualedit

import (
	"os"
	"path/filepath"
	"testing"
)

func TestApplyDirectSaveText(t *testing.T) {
	dir := t.TempDir()
	srcDir := filepath.Join(dir, "src")
	if err := os.MkdirAll(srcDir, 0755); err != nil {
		t.Fatal(err)
	}
	content := `function App() {
  return (
    <div>
      <h1 className="title">Hello RSS</h1>
    </div>
  );
}
`
	path := filepath.Join(srcDir, "App.tsx")
	if err := os.WriteFile(path, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}

	res, err := ApplyDirectSave(dir, SourceLocation{File: "src/App.tsx", Line: 4, Col: 6}, []Change{
		{Type: "text", OldText: "Hello RSS", NewText: "Updated Title"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Success {
		t.Fatalf("expected success, got %+v", res)
	}

	out, _ := os.ReadFile(path)
	if !contains(string(out), "Updated Title") {
		t.Fatalf("text not updated: %s", out)
	}
}

func TestApplyDirectSaveStyle(t *testing.T) {
	dir := t.TempDir()
	srcDir := filepath.Join(dir, "src")
	if err := os.MkdirAll(srcDir, 0755); err != nil {
		t.Fatal(err)
	}
	content := `export function Box() {
  return <p className="text-sm">Item</p>;
}
`
	path := filepath.Join(srcDir, "Box.tsx")
	if err := os.WriteFile(path, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}

	res, err := ApplyDirectSave(dir, SourceLocation{File: "src/Box.tsx", Line: 2, Col: 9}, []Change{
		{Type: "style", Property: "fontSize", Value: "20px"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Success {
		t.Fatalf("expected success, got %+v", res)
	}

	out, _ := os.ReadFile(path)
	text := string(out)
	if !contains(text, `fontSize: "20px"`) && !contains(text, `fontSize:"20px"`) {
		t.Fatalf("style not applied: %s", text)
	}
}

func TestApplyDirectSavePropText(t *testing.T) {
	dir := t.TempDir()
	srcDir := filepath.Join(dir, "src", "components")
	if err := os.MkdirAll(srcDir, 0755); err != nil {
		t.Fatal(err)
	}
	statCard := `export const StatCard = ({ title }: { title: string }) => (
  <p className="label">{title}</p>
);
`
	dashboard := `import { StatCard } from "./components/stat-card";

export function Dashboard() {
  return <StatCard title="正面舆情33" />;
}
`
	if err := os.WriteFile(filepath.Join(srcDir, "stat-card.tsx"), []byte(statCard), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "src", "Dashboard.tsx"), []byte(dashboard), 0644); err != nil {
		t.Fatal(err)
	}

	res, err := ApplyDirectSave(dir, SourceLocation{File: "src/components/stat-card.tsx", Line: 2, Col: 3}, []Change{
		{Type: "text", OldText: "正面舆情33", NewText: "正面舆情99"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Success {
		t.Fatalf("expected success, got %+v", res)
	}
	if res.File != "src/Dashboard.tsx" {
		t.Fatalf("expected call site file, got %s", res.File)
	}
	out, _ := os.ReadFile(filepath.Join(dir, "src", "Dashboard.tsx"))
	if !contains(string(out), `title="正面舆情99"`) {
		t.Fatalf("prop not updated: %s", out)
	}
}

func contains(s, sub string) bool {
	return len(sub) == 0 || len(s) >= len(sub) && (s == sub || len(s) > 0 && findSub(s, sub))
}

func findSub(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
