package tools

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	designmodels "github.com/kandev/kandev/internal/design/models"
)

type stubProjectLookup struct {
	project *designmodels.Project
	err     error
}

func (s stubProjectLookup) GetProjectByTaskID(_ context.Context, _ string) (*designmodels.Project, error) {
	return s.project, s.err
}

func TestExecutor_ReadWriteListFiles(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "hello.txt"), []byte("hi"), 0o644); err != nil {
		t.Fatal(err)
	}
	exec := NewExecutor(stubProjectLookup{project: &designmodels.Project{
		ProjectPath: root,
	}})

	read := exec.ReadFile(context.Background(), "task-1", "hello.txt")
	if !read.Success || read.Output != "hi" {
		t.Fatalf("ReadFile: %+v", read)
	}

	write := exec.WriteFile(context.Background(), "task-1", "new.txt", "content")
	if !write.Success {
		t.Fatalf("WriteFile: %+v", write)
	}

	list := exec.ListFiles(context.Background(), "task-1", "")
	if !list.Success {
		t.Fatalf("ListFiles: %+v", list)
	}
	if !containsLine(list.Output, "hello.txt") || !containsLine(list.Output, "new.txt") {
		t.Fatalf("ListFiles output missing files: %q", list.Output)
	}
}

func TestExecutor_ReadFileRejectsMissingPath(t *testing.T) {
	exec := NewExecutor(stubProjectLookup{project: &designmodels.Project{ProjectPath: t.TempDir()}})
	res := exec.ReadFile(context.Background(), "task-1", "")
	if res.Success || res.Error == "" {
		t.Fatalf("expected validation error, got %+v", res)
	}
}

func containsLine(haystack, needle string) bool {
	for _, line := range strings.Split(haystack, "\n") {
		if line == needle {
			return true
		}
	}
	return false
}

func TestExecutor_ExportPPTStub(t *testing.T) {
	exec := NewExecutor(stubProjectLookup{project: &designmodels.Project{ProjectPath: t.TempDir()}})
	res := exec.ExportPPT(context.Background(), "task-1")
	if res.Success {
		t.Fatal("expected ExportPPT stub to fail")
	}
	if !strings.Contains(res.Error, "not implemented") {
		t.Fatalf("unexpected error: %q", res.Error)
	}
}
