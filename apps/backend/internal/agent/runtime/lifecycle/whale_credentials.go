package lifecycle

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/kandev/kandev/internal/agent/agents"
)

type whaleCredentialsFile struct {
	DeepSeekAPIKey string `json:"deepseek_api_key,omitempty"`
}

// materializeWhaleCredentials writes project-local .whale/credentials.json when
// DEEPSEEK_API_KEY is present in the launch env. whale app-server resolves the
// key from WHALE_HOME/credentials.json when the env var is not visible to the
// child process spawned by whale-acp on session/new.
func materializeWhaleCredentials(workspacePath string, env map[string]string) error {
	if workspacePath == "" || len(env) == 0 {
		return nil
	}
	apiKey := strings.TrimSpace(env["DEEPSEEK_API_KEY"])
	if apiKey == "" {
		return nil
	}
	whaleHome := filepath.Join(workspacePath, ".whale")
	if err := os.MkdirAll(whaleHome, 0o755); err != nil {
		return fmt.Errorf("create .whale dir: %w", err)
	}
	payload, err := json.Marshal(whaleCredentialsFile{DeepSeekAPIKey: apiKey})
	if err != nil {
		return fmt.Errorf("marshal whale credentials: %w", err)
	}
	path := filepath.Join(whaleHome, "credentials.json")
	if err := os.WriteFile(path, payload, 0o600); err != nil {
		return fmt.Errorf("write whale credentials: %w", err)
	}
	return nil
}

func expandWhaleHomeEnv(env map[string]string, workspacePath string) {
	if env == nil || workspacePath == "" {
		return
	}
	home := strings.TrimSpace(env["WHALE_HOME"])
	if home == "" || home == ".whale" {
		env["WHALE_HOME"] = filepath.Join(workspacePath, ".whale")
	}
}

func isWhaleACPAgent(agentID string) bool {
	return agentID == agents.WhaleACPAgentID
}
