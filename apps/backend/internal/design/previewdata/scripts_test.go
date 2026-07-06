package previewdata

import (
	"strings"
	"testing"
)

func TestInjectPreviewScripts_injectsBridgeAndInspector(t *testing.T) {
	html := "<!DOCTYPE html><html><head></head><body><div id=root></div></body></html>"
	out := InjectPreviewScripts(html)
	if !strings.Contains(out, "__visualEditBridge") {
		t.Fatal("expected visual-edit bridge in injected HTML")
	}
	if !strings.Contains(out, "kandev-inspector") {
		t.Fatal("expected inspector script in injected HTML")
	}
	if strings.Contains(out, "<script><script>") {
		t.Fatal("double script wrapper must not appear")
	}
}

func TestStripScriptWrapper(t *testing.T) {
	raw := "<script>\n(function(){})();\n</script>"
	got := stripScriptWrapper(raw)
	if got != "(function(){})();" {
		t.Fatalf("stripScriptWrapper = %q", got)
	}
}
