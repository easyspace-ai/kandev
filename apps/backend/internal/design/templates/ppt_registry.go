package templates

// PPTRegistry is a Phase 5 extension stub for PPT template and panel registration.
var PPTRegistry = struct {
	TemplateIDs []string
	PanelIDs    []string
}{
	TemplateIDs: []string{"ppt-blank"},
	PanelIDs:    []string{"slides", "ppt"},
}

// RegisterPPTTemplate adds a PPT template id to the registry (no-op stub).
func RegisterPPTTemplate(id string) {
	for _, existing := range PPTRegistry.TemplateIDs {
		if existing == id {
			return
		}
	}
	PPTRegistry.TemplateIDs = append(PPTRegistry.TemplateIDs, id)
}
