package fs

import (
	"path/filepath"
	"testing"
)

func TestSafeJoin(t *testing.T) {
	root := t.TempDir()

	tests := []struct {
		name    string
		rel     string
		wantErr bool
	}{
		{"empty", "", false},
		{"simple", "src/App.tsx", false},
		{"leading slash", "/src/App.tsx", false},
		{"dot slash", "./src/App.tsx", false},
		{"dotdot", "../etc/passwd", true},
		{"embedded dotdot", "src/../../etc/passwd", true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := SafeJoin(root, tt.rel)
			if tt.wantErr {
				if err == nil {
					t.Fatalf("expected error for %q", tt.rel)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if tt.rel == "" {
				if got != root {
					t.Fatalf("got %q want root %q", got, root)
				}
				return
			}
			want := filepath.Join(root, filepath.Clean(NormalizeRelPath(tt.rel)))
			if got != want {
				t.Fatalf("got %q want %q", got, want)
			}
		})
	}
}

func TestPreviewBasePath(t *testing.T) {
	got := PreviewBasePath("550e8400-e29b-41d4-a716-446655440000")
	want := "/api/v1/design/projects/550e8400-e29b-41d4-a716-446655440000/preview/"
	if got != want {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestNormalizeToolPath(t *testing.T) {
	root := t.TempDir()
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		in   string
		want string
	}{
		{"/src/App.tsx", "src/App.tsx"},
		{"app/src/App.tsx", "src/App.tsx"},
		{"/app/src/App.tsx", "src/App.tsx"},
		{"src/App.tsx", "src/App.tsx"},
		{rootAbs + "/src/App.tsx", "src/App.tsx"},
		{filepath.Join(rootAbs, "src/App.tsx"), "src/App.tsx"},
		{"/api/v1/design/projects/abc/preview/src/App.tsx", "src/App.tsx"},
		{"api/v1/design/projects/abc/preview/src/App.tsx", "src/App.tsx"},
		{"/app", ""},
		{"/app/", ""},
	}
	for _, tt := range tests {
		got := NormalizeToolPath(rootAbs, tt.in, "vite-react")
		if got != tt.want {
			t.Fatalf("NormalizeToolPath(%q) = %q, want %q", tt.in, got, tt.want)
		}
	}
}

func TestNormalizeToolPathOutsideRoot(t *testing.T) {
	root := t.TempDir()
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		t.Fatal(err)
	}
	got := NormalizeToolPath(rootAbs, "/etc/passwd", "vite-react")
	if got != "etc/passwd" {
		t.Fatalf("outside absolute path should normalize to relative, got %q", got)
	}
}
