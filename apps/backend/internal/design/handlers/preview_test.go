package handlers

import "testing"

func TestViteRequestPath(t *testing.T) {
	projectID := "d4bee9b0-d44b-4a59-96e9-34935eae84ae"
	base := "/api/v1/design/projects/" + projectID + "/preview/"

	cases := []struct {
		subPath string
		want    string
	}{
		{"", base},
		{"/", base},
		{"/src/main.tsx", base + "src/main.tsx"},
		{"assets/index.js", base + "assets/index.js"},
	}
	for _, tc := range cases {
		if got := viteRequestPath(projectID, tc.subPath); got != tc.want {
			t.Fatalf("viteRequestPath(%q) = %q, want %q", tc.subPath, got, tc.want)
		}
	}
}

func TestBrowserPreviewPath(t *testing.T) {
	projectID := "abc"
	base := "/api/v1/design/projects/abc/preview/"

	if got := browserPreviewPath(projectID, "/"); got != base {
		t.Fatalf("root = %q, want %q", got, base)
	}
	viteAsset := "/api/v1/design/projects/abc/preview/assets/x.js"
	if got := browserPreviewPath(projectID, viteAsset); got != viteAsset {
		t.Fatalf("asset = %q, want %q", got, viteAsset)
	}
}
