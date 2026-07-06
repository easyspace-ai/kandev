package projectdata_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/projectdata"
)

func TestWriteAndLoadManifest(t *testing.T) {
	dir := t.TempDir()
	if err := projectdata.WriteManifest(dir, projectdata.Manifest{
		Template: "dashboard",
		DataDir:  "data",
		Serve:    projectdata.ServeSpec{Host: "0.0.0.0", Port: 8080},
	}); err != nil {
		t.Fatal(err)
	}
	got, err := projectdata.LoadManifest(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got.Template != "dashboard" || got.Serve.Port != 8080 {
		t.Fatalf("unexpected manifest: %+v", got)
	}
	if _, err := os.Stat(filepath.Join(dir, "luckable.yaml")); err != nil {
		t.Fatal(err)
	}
}
