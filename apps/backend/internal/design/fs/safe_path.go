// Package fs provides path safety helpers for project file access.
package fs

import (
	"fmt"
	"path/filepath"
	"regexp"
	"strings"
)

var (
	viteAppPrefix   = regexp.MustCompile(`^app/[^/]`)
	previewPathLeak = regexp.MustCompile(`^(?:/)?api/v1/(?:design/)?projects/[^/]+/preview/?`)
)

// NormalizeRelPath strips leading slashes and a ./ prefix so "/src/App.tsx" works.
func NormalizeRelPath(rel string) string {
	rel = strings.TrimSpace(rel)
	rel = filepath.ToSlash(rel)
	for strings.HasPrefix(rel, "/") {
		rel = strings.TrimPrefix(rel, "/")
	}
	rel = strings.TrimPrefix(rel, "./")
	return rel
}

// stripPreviewPathLeak removes preview-proxy prefixes models copy from browser URLs.
func stripPreviewPathLeak(pathSlash string) string {
	if loc := previewPathLeak.FindStringIndex(pathSlash); loc != nil {
		return pathSlash[loc[1]:]
	}
	return pathSlash
}

// stripProjectRootPrefix returns the path relative to projectRoot when pathSlash
// is an absolute path inside the project, or already embeds the project root.
func stripProjectRootPrefix(projectRoot, pathSlash string) (string, bool) {
	if projectRoot == "" {
		return pathSlash, false
	}
	rootSlash := filepath.ToSlash(filepath.Clean(projectRoot))
	switch {
	case strings.HasPrefix(pathSlash, rootSlash+"/"):
		return pathSlash[len(rootSlash)+1:], true
	case pathSlash == rootSlash:
		return "", true
	}
	return pathSlash, false
}

// NormalizeToolPath rewrites model-supplied paths before SafeJoin.
// Strips absolute project prefixes, preview URL leaks, and vite-react /app/ sandbox paths.
func NormalizeToolPath(projectRoot, rel, frameworkID string) string {
	rel = strings.TrimSpace(rel)
	if rel == "" {
		return rel
	}

	if frameworkID == "" {
		frameworkID = "vite-react"
	}

	pathSlash := filepath.ToSlash(rel)

	// Sandbox bind-mount leak: /app and /app/... (Doable copilot-engine parity).
	if pathSlash == "/app" || pathSlash == "/app/" {
		return ""
	}
	if strings.HasPrefix(pathSlash, "/app/") {
		pathSlash = pathSlash[len("/app/"):]
		rel = pathSlash
	}

	pathSlash = stripPreviewPathLeak(pathSlash)
	rel = pathSlash

	rel = normalizeProjectRelativePath(projectRoot, rel)

	if frameworkID == "vite-react" && viteAppPrefix.MatchString(rel) {
		rel = rel[4:]
	}
	return rel
}

func normalizeProjectRelativePath(projectRoot, rel string) string {
	if projectRoot == "" {
		return NormalizeRelPath(rel)
	}
	if filepath.IsAbs(rel) {
		cleanSlash := filepath.ToSlash(filepath.Clean(rel))
		if stripped, ok := stripProjectRootPrefix(projectRoot, cleanSlash); ok {
			return stripped
		}
		return NormalizeRelPath(rel)
	}
	rel = NormalizeRelPath(rel)
	if stripped, ok := stripProjectRootPrefix(projectRoot, rel); ok {
		return stripped
	}
	return rel
}

// SafeJoin resolves rel within root, rejecting path traversal and absolute paths.
func SafeJoin(root, rel string) (string, error) {
	if rel == "" {
		return root, nil
	}

	rel = NormalizeRelPath(rel)
	if rel == "" {
		return root, nil
	}
	if strings.Contains(rel, "..") {
		return "", fmt.Errorf("path traversal not allowed")
	}
	if filepath.IsAbs(rel) {
		return "", fmt.Errorf("absolute paths not allowed")
	}

	clean := filepath.Clean(rel)
	if clean == ".." || strings.HasPrefix(clean, "../") {
		return "", fmt.Errorf("path traversal not allowed")
	}

	full := filepath.Join(root, clean)
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		return "", err
	}
	fullAbs, err := filepath.Abs(full)
	if err != nil {
		return "", err
	}

	if fullAbs != rootAbs && !strings.HasPrefix(fullAbs, rootAbs+string(filepath.Separator)) {
		return "", fmt.Errorf("path escapes project root")
	}

	return fullAbs, nil
}

// PreviewBasePath returns the Vite base path for a project's preview proxy.
func PreviewBasePath(projectID string) string {
	return fmt.Sprintf("/api/v1/design/projects/%s/preview/", projectID)
}
