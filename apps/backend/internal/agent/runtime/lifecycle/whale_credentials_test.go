package lifecycle

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestMaterializeWhaleCredentials_WritesProjectCredentials(t *testing.T) {
	workspace := t.TempDir()
	env := map[string]string{"DEEPSEEK_API_KEY": "sk-test0000000000000000"}

	if err := materializeWhaleCredentials(workspace, env); err != nil {
		t.Fatalf("materializeWhaleCredentials: %v", err)
	}

	path := filepath.Join(workspace, ".whale", "credentials.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read credentials.json: %v", err)
	}
	var creds whaleCredentialsFile
	if err := json.Unmarshal(raw, &creds); err != nil {
		t.Fatalf("unmarshal credentials: %v", err)
	}
	if creds.DeepSeekAPIKey != env["DEEPSEEK_API_KEY"] {
		t.Fatalf("DeepSeekAPIKey = %q, want %q", creds.DeepSeekAPIKey, env["DEEPSEEK_API_KEY"])
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("stat credentials.json: %v", err)
	}
	if info.Mode().Perm() != 0o600 {
		t.Fatalf("credentials.json mode = %o, want 0600", info.Mode().Perm())
	}
}

func TestMaterializeWhaleCredentials_NoKeyIsNoOp(t *testing.T) {
	workspace := t.TempDir()
	if err := materializeWhaleCredentials(workspace, map[string]string{}); err != nil {
		t.Fatalf("materializeWhaleCredentials: %v", err)
	}
	if _, err := os.Stat(filepath.Join(workspace, ".whale", "credentials.json")); !os.IsNotExist(err) {
		t.Fatalf("expected no credentials file, err=%v", err)
	}
}

func TestExpandWhaleHomeEnv(t *testing.T) {
	env := map[string]string{"WHALE_HOME": ".whale"}
	expandWhaleHomeEnv(env, "/tmp/project")
	want := filepath.Join("/tmp/project", ".whale")
	if env["WHALE_HOME"] != want {
		t.Fatalf("WHALE_HOME = %q, want %q", env["WHALE_HOME"], want)
	}
}
