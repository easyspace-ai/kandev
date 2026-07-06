package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/previewdata"
	"github.com/kandev/kandev/internal/design/service"
)

func testLuckableHandler(t *testing.T) *Handler {
	t.Helper()
	log, err := logger.NewLogger(logger.LoggingConfig{Level: "error", Format: "json"})
	if err != nil {
		t.Fatal(err)
	}
	return NewHandler(service.NewService(service.Options{Log: log}), log)
}

func TestLuckableDataQueryRequiresAPIHeader(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := testLuckableHandler(t)

	body := bytes.NewBufferString(`{"sql":"SELECT 1 AS n"}`)
	req := httptest.NewRequest(http.MethodPost, "/__luckable/data/query", body)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()

	r := gin.New()
	RegisterLuckableDataRoutes(r, h)
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", rec.Code)
	}
}

func TestLuckableDataQueryRequiresBearerToken(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := testLuckableHandler(t)

	req := httptest.NewRequest(http.MethodPost, "/__luckable/data/query", bytes.NewBufferString(`{"sql":"SELECT 1 AS n"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Luckable-Data-Api", "1")
	rec := httptest.NewRecorder()

	r := gin.New()
	RegisterLuckableDataRoutes(r, h)
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, want 401", rec.Code)
	}
}

func TestLuckableDataTokenMint(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := testLuckableHandler(t)
	projectID := "72d27fc2-adc0-43c3-b5db-f6b392597848"

	payload, _ := json.Marshal(map[string]string{"projectId": projectID})
	req := httptest.NewRequest(http.MethodPost, "/__luckable/data/token", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()

	r := gin.New()
	RegisterLuckableDataRoutes(r, h)
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	got, err := previewdata.ParseProjectID(resp.Token)
	if err != nil {
		t.Fatal(err)
	}
	if got != projectID {
		t.Fatalf("project id = %q, want %q", got, projectID)
	}
}
