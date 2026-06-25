package projectdata

import (
	"encoding/json"
	"os"
	"testing"
)

func TestRegisterUploadedFile(t *testing.T) {
	base := t.TempDir()
	projectID := "proj-1"
	if err := EnsureLayout(base, projectID); err != nil {
		t.Fatal(err)
	}

	catalog, err := RegisterUploadedFile(base, projectID, "sales.csv")
	if err != nil {
		t.Fatal(err)
	}
	if catalog != "sales" {
		t.Fatalf("expected catalog sales, got %q", catalog)
	}

	raw, err := os.ReadFile(PlyDBConfigPath(base, projectID))
	if err != nil {
		t.Fatal(err)
	}
	var cfg map[string]any
	if err := json.Unmarshal(raw, &cfg); err != nil {
		t.Fatal(err)
	}
	databases := cfg["databases"].(map[string]any)
	entry, ok := databases["sales"].(map[string]any)
	if !ok {
		t.Fatalf("missing sales catalog: %#v", databases)
	}
	if entry["type"] != "file" {
		t.Fatalf("expected type file, got %#v", entry["type"])
	}
	if entry["path"] != "./files/sales.csv" {
		t.Fatalf("unexpected path: %#v", entry["path"])
	}

	catalog2, err := RegisterUploadedFile(base, projectID, "sales.csv")
	if err != nil {
		t.Fatal(err)
	}
	if catalog2 != "sales" {
		t.Fatalf("expected same catalog on re-upload, got %q", catalog2)
	}

	catalog3, err := RegisterUploadedFile(base, projectID, "sales.json")
	if err != nil {
		t.Fatal(err)
	}
	if catalog3 != "sales_2" {
		t.Fatalf("expected catalog sales_2, got %q", catalog3)
	}

	if _, err := RegisterUploadedFile(base, projectID, "bad.txt"); err == nil {
		t.Fatal("expected error for unsupported extension")
	}

	// RegisterUploadedFile does not write the file itself; only plydb entry.
	t.Log("RegisterUploadedFile records plydb metadata without copying file bytes")
}
