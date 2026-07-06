// Package previewdata mints short-lived tokens for design preview data APIs.
package previewdata

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

const defaultPreviewJWTSecret = "kandev-design-preview-dev"

var (
	secretOnce sync.Once
	signSecret string
)

func signingSecret() string {
	secretOnce.Do(func() {
		if v := os.Getenv("KANDEV_DESIGN_PREVIEW_JWT_SECRET"); v != "" {
			signSecret = v
			return
		}
		signSecret = defaultPreviewJWTSecret
	})
	return signSecret
}

// MintToken returns a bearer token scoped to a design project preview session.
func MintToken(projectID string) (string, error) {
	if projectID == "" {
		return "", fmt.Errorf("project id is required")
	}
	exp := time.Now().Add(15 * time.Minute).Unix()
	payload := projectID + "|" + strconv.FormatInt(exp, 10)
	mac := hmac.New(sha256.New, []byte(signingSecret()))
	_, _ = mac.Write([]byte(payload))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	raw := payload + "|" + sig
	return base64.RawURLEncoding.EncodeToString([]byte(raw)), nil
}

// ParseProjectID validates a preview bearer token and returns the project id.
func ParseProjectID(tokenStr string) (string, error) {
	raw, err := base64.RawURLEncoding.DecodeString(strings.TrimSpace(tokenStr))
	if err != nil {
		return "", fmt.Errorf("invalid token encoding")
	}
	parts := strings.Split(string(raw), "|")
	if len(parts) != 3 {
		return "", fmt.Errorf("invalid token format")
	}
	projectID, expRaw, sig := parts[0], parts[1], parts[2]
	if projectID == "" {
		return "", fmt.Errorf("invalid token claims")
	}
	exp, err := strconv.ParseInt(expRaw, 10, 64)
	if err != nil {
		return "", fmt.Errorf("invalid token expiry")
	}
	if time.Now().Unix() > exp {
		return "", fmt.Errorf("token expired")
	}
	payload := projectID + "|" + expRaw
	mac := hmac.New(sha256.New, []byte(signingSecret()))
	_, _ = mac.Write([]byte(payload))
	expected := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(sig), []byte(expected)) {
		return "", fmt.Errorf("invalid token signature")
	}
	return projectID, nil
}
