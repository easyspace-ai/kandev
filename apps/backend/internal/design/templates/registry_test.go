package templates

import (
	"strings"
	"testing"
)

func TestGetDefault(t *testing.T) {
	tpl, err := Get("")
	if err != nil {
		t.Fatal(err)
	}
	if tpl.ID != DefaultID {
		t.Fatalf("expected %q, got %q", DefaultID, tpl.ID)
	}
}

func TestGetUnknown(t *testing.T) {
	_, err := Get("not-a-template")
	if err == nil {
		t.Fatal("expected error for unknown template")
	}
}

func TestListIncludesCoreTemplates(t *testing.T) {
	ids := map[string]bool{}
	for _, tpl := range List() {
		ids[tpl.ID] = true
	}
	for _, want := range []string{"dashboard", "landing", "admin", "website", "blank"} {
		if !ids[want] {
			t.Fatalf("missing template %q in List()", want)
		}
	}
}

func TestPromptBlock(t *testing.T) {
	block := PromptBlock("landing")
	if block == "" || !strings.Contains(block, "Marketing Landing") {
		t.Fatalf("unexpected prompt block: %q", block)
	}
}
