package handlers

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/http/httputil"
	"net/url"
	"strings"
	"testing"

	"github.com/kandev/kandev/internal/design/fs"
)

func newPreviewReverseProxy(target *url.URL, targetPath, projectID string) *httputil.ReverseProxy {
	proxy := &httputil.ReverseProxy{}
	proxy.Rewrite = func(req *httputil.ProxyRequest) {
		req.SetURL(target)
		req.Out.URL.Path = targetPath
		if req.In.URL.RawQuery != "" {
			req.Out.URL.RawQuery = req.In.URL.RawQuery
		}
	}
	proxy.ModifyResponse = func(resp *http.Response) error {
		rewritePreviewLocation(resp, target.String(), projectID)
		return rewritePreviewHTML(resp, projectID)
	}
	return proxy
}

func TestPreviewReverseProxyRewritesHTML(t *testing.T) {
	projectID := "d4bee9b0-d44b-4a59-96e9-34935eae84ae"
	basePath := fs.PreviewBasePath(projectID)

	vite := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != basePath {
			t.Fatalf("vite path = %q, want %q", r.URL.Path, basePath)
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = io.WriteString(w, "<html><head></head><body>ok</body></html>")
	}))
	defer vite.Close()

	target, err := url.Parse(vite.URL)
	if err != nil {
		t.Fatal(err)
	}

	proxy := newPreviewReverseProxy(target, basePath, projectID)

	req := httptest.NewRequest(http.MethodGet, basePath+"?workspaceId=ws-1", nil)
	rec := httptest.NewRecorder()
	proxy.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200; body=%q", rec.Code, rec.Body.String())
	}
	body := rec.Body.String()
	if !strings.Contains(body, "__LUCKABLE_PROJECT_ID") {
		t.Fatalf("missing injected luckable project id: %q", body)
	}
	if !strings.Contains(body, "__LUCKABLE_REFRESH_DATA_TOKEN") {
		t.Fatalf("missing injected refresh hook: %q", body)
	}
}
