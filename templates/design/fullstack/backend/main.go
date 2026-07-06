// Standalone project backend: serves embedded frontend + data/ API.
// Run from project root: ./dist/myapp  (expects ./data/ alongside binary or -data-dir flag)
package main

import (
	"database/sql"
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	_ "modernc.org/sqlite"
)

//go:embed dist/*
var staticFS embed.FS

const (
	dataAPIHeader       = "X-Luckable-Data-Api"
	standaloneProjectID = "standalone"
	defaultDevJWTSecret = "luckable-standalone-dev"
)

func main() {
	dataDir := flag.String("data-dir", "", "path to data directory (default: ./data or LUCKABLE_DATA_DIR)")
	addr := flag.String("addr", envOr("LUCKABLE_ADDR", ":7777"), "listen address")
	flag.Parse()

	absData, err := resolveDataRoot(*dataDir)
	if err != nil {
		panic(err)
	}
	if err := os.MkdirAll(absData, 0o755); err != nil {
		panic(err)
	}

	jwtSecret := envOr("LUCKABLE_JWT_SECRET", defaultDevJWTSecret)
	if jwtSecret == defaultDevJWTSecret {
		fmt.Println("warning: using default LUCKABLE_JWT_SECRET; set LUCKABLE_JWT_SECRET in production")
	}

	dbPath := filepath.Join(absData, "app.db")
	db, err := sql.Open("sqlite", dbPath+"?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)")
	if err != nil {
		panic(err)
	}
	defer db.Close()

	r := gin.Default()
	r.Use(cors())

	api := r.Group("/__luckable/data")
	api.POST("/token", func(c *gin.Context) { tokenHandler(c, jwtSecret) })
	api.POST("/schema", func(c *gin.Context) { withDataAuth(c, jwtSecret, func() { schemaHandler(c, db) }) })
	api.GET("/schema", func(c *gin.Context) { withDataAuth(c, jwtSecret, func() { schemaHandler(c, db) }) })
	api.POST("/query", func(c *gin.Context) { withDataAuth(c, jwtSecret, func() { queryHandler(c, db, absData) }) })
	api.GET("/sources", func(c *gin.Context) { withDataAuth(c, jwtSecret, func() { sourcesHandler(c, absData) }) })
	api.POST("/sources", func(c *gin.Context) { withDataAuth(c, jwtSecret, func() { sourcesHandler(c, absData) }) })

	r.GET("/api/dashboards/:name", func(c *gin.Context) {
		p := filepath.Join(absData, "dashboards", c.Param("name")+".json")
		raw, err := os.ReadFile(p)
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
			return
		}
		c.Data(http.StatusOK, "application/json", raw)
	})

	// Job/webhook stubs for Kandev data/jobs integration (Phase 4 MVP).
	r.POST("/api/webhook/:name", func(c *gin.Context) {
		c.JSON(http.StatusAccepted, gin.H{
			"status":  "accepted",
			"webhook": c.Param("name"),
			"message": "webhook stub; wire to data/jobs executor in production",
		})
	})
	r.POST("/api/jobs/:id/run", func(c *gin.Context) {
		c.JSON(http.StatusAccepted, gin.H{
			"status": "accepted",
			"job_id": c.Param("id"),
			"message": "job run stub; invoke luckable serve job runner",
		})
	})

	sub, _ := fs.Sub(staticFS, "dist")
	r.NoRoute(gin.WrapH(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		if strings.Contains(req.Header.Get("Accept"), "text/html") {
			serveHTMLWithToken(w, req, sub, jwtSecret)
			return
		}
		http.FileServer(http.FS(sub)).ServeHTTP(w, req)
	})))

	fmt.Println("listening on", *addr, "data=", absData)
	_ = r.Run(*addr)
}

func resolveDataRoot(flagValue string) (string, error) {
	dir := flagValue
	if dir == "" {
		dir = os.Getenv("LUCKABLE_DATA_DIR")
	}
	if dir == "" {
		dir = "data"
	}
	return filepath.Abs(dir)
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func cors() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Luckable-Data-Api")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func requireDataAPIHeader(c *gin.Context) bool {
	if c.GetHeader(dataAPIHeader) != "1" {
		c.JSON(http.StatusBadRequest, gin.H{
			"ok":    false,
			"error": gin.H{"code": "PARAMS_INVALID", "message": "Missing or wrong X-Luckable-Data-Api header (expected '1')"},
		})
		return false
	}
	return true
}

type projectClaims struct {
	ProjectID string `json:"projectId"`
	Kind      string `json:"kind"`
	jwt.RegisteredClaims
}

func withDataAuth(c *gin.Context, secret string, next func()) {
	if !requireDataAPIHeader(c) {
		return
	}
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
		c.JSON(http.StatusUnauthorized, gin.H{"ok": false, "error": gin.H{"code": "UNAUTHORIZED", "message": "missing bearer token"}})
		return
	}
	tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
	token, err := jwt.ParseWithClaims(tokenStr, &projectClaims{}, func(t *jwt.Token) (any, error) {
		if t.Method != jwt.SigningMethodHS256 {
			return nil, fmt.Errorf("unexpected signing method")
		}
		return []byte(secret), nil
	})
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"ok": false, "error": gin.H{"code": "UNAUTHORIZED", "message": "invalid token"}})
		return
	}
	claims, ok := token.Claims.(*projectClaims)
	if !ok || !token.Valid || claims.Kind != "connector-proxy" {
		c.JSON(http.StatusUnauthorized, gin.H{"ok": false, "error": gin.H{"code": "UNAUTHORIZED", "message": "invalid token claims"}})
		return
	}
	next()
}

func tokenHandler(c *gin.Context, secret string) {
	now := time.Now()
	lifetime := 15 * time.Minute
	claims := projectClaims{
		ProjectID: standaloneProjectID,
		Kind:      "connector-proxy",
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(lifetime)),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := token.SignedString([]byte(secret))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mint token"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"token": signed, "expiresIn": int(lifetime.Seconds())})
}

func serveHTMLWithToken(w http.ResponseWriter, req *http.Request, sub fs.FS, secret string) {
	path := req.URL.Path
	if path == "/" {
		path = "/index.html"
	}
	raw, err := fs.ReadFile(sub, strings.TrimPrefix(path, "/"))
	if err != nil {
		http.NotFound(w, req)
		return
	}
	html := string(raw)
	token, _, _ := mintToken(secret)
	snippet := fmt.Sprintf(`<script>window.__LUCKABLE_DATA_TOKEN=%q;window.__DOABLE_DATA_TOKEN=%q;</script>`, token, token)
	if idx := strings.Index(strings.ToLower(html), "<head>"); idx >= 0 {
		insertAt := idx + len("<head>")
		html = html[:insertAt] + snippet + html[insertAt:]
	} else {
		html = snippet + html
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write([]byte(html))
}

func mintToken(secret string) (string, int, error) {
	now := time.Now()
	lifetime := 15 * time.Minute
	claims := projectClaims{
		ProjectID: standaloneProjectID,
		Kind:      "connector-proxy",
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(lifetime)),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := token.SignedString([]byte(secret))
	if err != nil {
		return "", 0, err
	}
	return signed, int(lifetime.Seconds()), nil
}

func schemaHandler(c *gin.Context, db *sql.DB) {
	rows, err := db.Query(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_luckable_%' ORDER BY name`)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"ok": false, "error": gin.H{"code": "INTERNAL", "message": err.Error()}})
		return
	}
	defer rows.Close()
	var tables []gin.H
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			continue
		}
		tables = append(tables, gin.H{"name": name, "rowCount": 0, "columns": []any{}, "indexes": []any{}})
	}
	if tables == nil {
		tables = []gin.H{}
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "tables": tables})
}

func queryHandler(c *gin.Context, db *sql.DB, dataDir string) {
	var body struct {
		SQL string `json:"sql"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || strings.TrimSpace(body.SQL) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": gin.H{"code": "PARAMS_INVALID", "message": "sql is required"}})
		return
	}
	sqlText := strings.TrimSpace(body.SQL)
	fields := strings.Fields(sqlText)
	if len(fields) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": gin.H{"code": "PARAMS_INVALID", "message": "sql is required"}})
		return
	}
	upper := strings.ToUpper(fields[0])
	if upper != "SELECT" && upper != "WITH" && upper != "INSERT" && upper != "UPDATE" && upper != "DELETE" {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": gin.H{"code": "FORBIDDEN_STMT", "message": "only SELECT, INSERT, UPDATE, DELETE are allowed"}})
		return
	}
	if strings.Contains(sqlText, `"`) && strings.Contains(sqlText, `.`) {
		c.JSON(http.StatusNotImplemented, gin.H{"ok": false, "error": gin.H{"code": "FEDERATION_UNAVAILABLE", "message": "federated SQL requires rebuilding backend with CGO_ENABLED=1 and plydb"}})
		return
	}
	rows, err := db.Query(sqlText)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": gin.H{"code": "SYNTAX", "message": err.Error()}})
		return
	}
	defer rows.Close()
	cols, _ := rows.Columns()
	var out []map[string]any
	for rows.Next() {
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			break
		}
		row := map[string]any{}
		for i, col := range cols {
			row[col] = vals[i]
		}
		out = append(out, row)
	}
	if out == nil {
		out = []map[string]any{}
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "rows": out, "rowCount": len(out), "fields": cols, "truncated": false, "federated": false})
}

type plydbConfig struct {
	Databases map[string]plydbDatabase `json:"databases"`
}

type plydbDatabase struct {
	Type     string `json:"type"`
	Path     string `json:"path"`
	Metadata struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	} `json:"metadata"`
}

func sourcesHandler(c *gin.Context, dataDir string) {
	cfgPath := filepath.Join(dataDir, "plydb.json")
	raw, err := os.ReadFile(cfgPath)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"ok": true, "sources": []any{}})
		return
	}
	var cfg plydbConfig
	if err := json.Unmarshal(raw, &cfg); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": gin.H{"code": "CONFIG_INVALID", "message": err.Error()}})
		return
	}
	sources := make([]gin.H, 0, len(cfg.Databases))
	for catalog, db := range cfg.Databases {
		path := db.Path
		if path != "" && !filepath.IsAbs(path) {
			path = filepath.Join(dataDir, strings.TrimPrefix(strings.TrimPrefix(path, "./"), ".\\"))
		}
		sources = append(sources, gin.H{
			"name":        db.Metadata.Name,
			"catalog":     catalog,
			"type":        db.Type,
			"description": db.Metadata.Description,
			"path":        path,
		})
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "sources": sources})
}
