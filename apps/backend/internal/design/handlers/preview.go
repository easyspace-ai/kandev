package handlers

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/fs"
	"github.com/kandev/kandev/internal/design/previewdata"
)

func registerPreviewRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/preview/*path", h.previewProxy)
}

func (h *Handler) previewProxy(c *gin.Context) {
	projectID := c.Param("id")
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), projectID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	ds := h.svc.DevManager().Get(projectID)
	if ds == nil || !ds.Running {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			jsonKeyError: "dev server not running",
			"hint":       fmt.Sprintf("POST /api/v1/design/projects/%s/dev-server/restart?workspaceId=%s", projectID, project.WorkspaceID),
			"message":    "Start or restart the Vite dev server for this project.",
		})
		return
	}

	subPath := c.Param("path")
	targetPath := viteRequestPath(projectID, subPath)

	target, err := url.Parse(ds.URL)
	if err != nil || target.Host == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			jsonKeyError: "dev server URL is invalid",
			"message":    "Restart the Vite dev server for this project.",
		})
		return
	}
	// Use a bare ReverseProxy with Rewrite only. NewSingleHostReverseProxy plus a
	// custom Rewrite leaves both Director and Rewrite set on Go 1.26+, which
	// makes ServeHTTP fail immediately with 502 Bad Gateway.
	proxy := &httputil.ReverseProxy{}
	proxy.Rewrite = func(req *httputil.ProxyRequest) {
		req.SetURL(target)
		req.Out.URL.Path = targetPath
		if c.Request.URL.RawQuery != "" {
			req.Out.URL.RawQuery = c.Request.URL.RawQuery
		}
	}
	proxy.ModifyResponse = func(resp *http.Response) error {
		rewritePreviewLocation(resp, ds.URL, projectID)
		return rewritePreviewHTML(resp, projectID)
	}
	// mid-stream (iframe reload, navigation cancel). Gin recovery logs that as
	// a panic; swallow the sentinel and re-raise anything else.
	defer func() {
		if r := recover(); r != nil && r != http.ErrAbortHandler {
			panic(r)
		}
	}()
	proxy.ServeHTTP(c.Writer, c.Request)
}

// viteRequestPath maps a browser preview subpath to the Vite dev server path.
// Vite is started with --base /api/v1/design/projects/{id}/preview/, so requests
// must target that prefix — forwarding to "/" causes redirect loops.
func viteRequestPath(projectID, subPath string) string {
	base := strings.TrimSuffix(fs.PreviewBasePath(projectID), "/")
	if subPath == "" || subPath == "/" {
		return base + "/"
	}
	if !strings.HasPrefix(subPath, "/") {
		subPath = "/" + subPath
	}
	return base + subPath
}

func rewritePreviewLocation(resp *http.Response, devServerURL, projectID string) {
	loc := resp.Header.Get("Location")
	if loc == "" {
		return
	}
	loc = strings.TrimPrefix(loc, devServerURL)
	if loc == "" {
		loc = "/"
	}
	resp.Header.Set("Location", browserPreviewPath(projectID, loc))
}

func browserPreviewPath(projectID, vitePath string) string {
	previewBase := strings.TrimSuffix(fs.PreviewBasePath(projectID), "/")
	if vitePath == "" || vitePath == "/" {
		return fs.PreviewBasePath(projectID)
	}
	if !strings.HasPrefix(vitePath, "/") {
		vitePath = "/" + vitePath
	}
	if strings.HasPrefix(vitePath, previewBase) {
		return vitePath
	}
	return previewBase + vitePath
}

func rewritePreviewHTML(resp *http.Response, projectID string) error {
	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "text/html") {
		return nil
	}
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return err
	}
	_ = resp.Body.Close()
	token, _ := previewdata.MintToken(projectID)
	snippet := previewdata.InjectHTMLScript(projectID, token)
	html := string(body)
	lower := strings.ToLower(html)
	if idx := strings.Index(lower, "<head>"); idx >= 0 {
		insertAt := idx + len("<head>")
		html = html[:insertAt] + snippet + html[insertAt:]
	} else {
		html = snippet + html
	}
	html = previewdata.InjectPreviewScripts(html)
	resp.Body = io.NopCloser(bytes.NewReader([]byte(html)))
	resp.ContentLength = int64(len(html))
	resp.Header.Set("Content-Length", fmt.Sprintf("%d", len(html)))
	return nil
}
