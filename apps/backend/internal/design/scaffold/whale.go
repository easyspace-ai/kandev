package scaffold

import (
	"os"
	"path/filepath"
)

const (
	whaleConfigToml = `# Project-level Whale configuration (bundled agent).
# API keys are injected by Kandev at launch; set model id only here.
# Valid models: deepseek-v4-flash | deepseek-v4-pro
model = "deepseek-v4-flash"
`
	whaleMCPJSON = `{
  "mcpServers": {}
}
`
	whaleAgentsMD = `# Design project agents

Use bundled design skills under .whale/skills and .agents/skills.
`
)

// MaterializeWhaleSkeleton writes .whale/ project contract files.
func MaterializeWhaleSkeleton(projectPath string) error {
	root := filepath.Join(projectPath, ".whale")
	if err := os.MkdirAll(filepath.Join(root, "skills"), 0o755); err != nil {
		return err
	}
	if err := writeIfMissing(filepath.Join(root, "config.toml"), whaleConfigToml); err != nil {
		return err
	}
	if err := writeIfMissing(filepath.Join(root, "mcp.json"), whaleMCPJSON); err != nil {
		return err
	}
	return writeIfMissing(filepath.Join(root, "AGENTS.md"), whaleAgentsMD)
}

func writeIfMissing(path, content string) error {
	if _, err := os.Stat(path); err == nil {
		return nil
	}
	return os.WriteFile(path, []byte(content), 0o644)
}
