package tools

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const commandTimeout = 120 * time.Second

var commandDenylist = []string{
	"rm -rf /",
	"rm -rf /*",
	":(){ :|:& };:",
	"mkfs.",
	"dd if=",
	"> /dev/sd",
	"curl | sh",
	"wget | sh",
	"curl|sh",
	"wget|sh",
	"chmod 777 /",
	"chown -R /",
}

func runProjectCommand(ctx context.Context, projectPath, command string) Result {
	command = strings.TrimSpace(command)
	if command == "" {
		return Result{Success: false, Error: "command is required"}
	}
	if blocked, reason := isCommandBlocked(command); blocked {
		return Result{Success: false, Error: reason}
	}

	normalized := strings.ToLower(command)
	switch {
	case normalized == "npm install" || normalized == "pnpm install" || normalized == "yarn install":
		return runPackageManager(ctx, projectPath, "install", nil)
	case normalized == "npm run build" || normalized == "pnpm run build" || normalized == "yarn run build":
		return runPackageManager(ctx, projectPath, "run", []string{"build"})
	case strings.HasPrefix(normalized, "npm install "):
		pkgs := strings.Fields(command)[2:]
		return runPackageManager(ctx, projectPath, "install", pkgs)
	case strings.HasPrefix(normalized, "pnpm install "):
		pkgs := strings.Fields(command)[2:]
		return runPackageManager(ctx, projectPath, "install", pkgs)
	case strings.HasPrefix(normalized, "yarn add "):
		pkgs := strings.Fields(command)[2:]
		return runPackageManager(ctx, projectPath, "add", pkgs)
	default:
		return runShellCommand(ctx, projectPath, command)
	}
}

func runPackageManager(ctx context.Context, projectPath, subcmd string, args []string) Result {
	pm := detectPackageManager(projectPath)
	cmdArgs := append([]string{subcmd}, args...)
	cmd := exec.CommandContext(ctx, pm, cmdArgs...)
	cmd.Dir = projectPath
	output, err := cmd.CombinedOutput()
	if err != nil {
		return Result{Success: false, Output: string(output), Error: err.Error()}
	}
	return Result{Success: true, Output: string(output)}
}

func runShellCommand(ctx context.Context, projectPath, command string) Result {
	cmdCtx, cancel := context.WithTimeout(ctx, commandTimeout)
	defer cancel()
	cmd := exec.CommandContext(cmdCtx, "sh", "-c", command)
	cmd.Dir = projectPath
	cmd.Env = append(os.Environ(), "NODE_ENV=development")
	output, err := cmd.CombinedOutput()
	if cmdCtx.Err() == context.DeadlineExceeded {
		return Result{Success: false, Output: string(output), Error: "command timed out after 120s"}
	}
	if err != nil {
		return Result{Success: false, Output: string(output), Error: err.Error()}
	}
	return Result{Success: true, Output: string(output)}
}

func isCommandBlocked(command string) (bool, string) {
	lower := strings.ToLower(strings.TrimSpace(command))
	for _, blocked := range commandDenylist {
		if strings.Contains(lower, blocked) {
			return true, "command blocked by security policy"
		}
	}
	return false, ""
}

func detectPackageManager(projectPath string) string {
	if _, err := os.Stat(filepath.Join(projectPath, "pnpm-lock.yaml")); err == nil {
		return "pnpm"
	}
	if _, err := os.Stat(filepath.Join(projectPath, "yarn.lock")); err == nil {
		return "yarn"
	}
	return "npm"
}
