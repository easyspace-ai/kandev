package standalone

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/kandev/kandev/internal/design/jobs"
)

// ServeOptions configures luckable serve.
type ServeOptions struct {
	ProjectRoot string
	DataDir     string
	Addr        string
}

// PackageOptions configures luckable package.
type PackageOptions struct {
	ProjectRoot string
	OutputDir   string
}

// RunServe starts a static file server for the project dist plus an optional routine tick loop.
func RunServe(opts ServeOptions) error {
	root := opts.ProjectRoot
	if root == "" {
		root = "."
	}
	dataDir, err := resolveDataDir(root, opts.DataDir)
	if err != nil {
		return err
	}
	addr := opts.Addr
	if addr == "" {
		addr = ":7777"
	}
	staticDir, err := resolveStaticDir(root)
	if err != nil {
		return err
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	sched := jobs.NewScheduler(root)
	go routineTickLoop(ctx, sched, 60*time.Second)

	mux := http.NewServeMux()
	mux.Handle("/", http.FileServer(http.Dir(staticDir)))
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	fmt.Fprintf(os.Stdout, "luckable serve: project=%s data=%s static=%s addr=%s WHALE_HOME=%s/.whale\n",
		root, dataDir, staticDir, addr, root)
	return http.ListenAndServe(addr, mux)
}

// RunPackage copies a deployable project tree to output.
func RunPackage(opts PackageOptions) error {
	root := opts.ProjectRoot
	if root == "" {
		root = "."
	}
	out := opts.OutputDir
	if out == "" {
		out = "./dist/luckable-package"
	}
	if err := os.MkdirAll(out, 0o755); err != nil {
		return err
	}
	for _, rel := range []string{"data", ".whale", "luckable.yaml"} {
		src := filepath.Join(root, rel)
		if _, err := os.Stat(src); err != nil {
			if os.IsNotExist(err) {
				continue
			}
			return err
		}
		if err := copyPath(src, filepath.Join(out, rel)); err != nil {
			return fmt.Errorf("copy %s: %w", rel, err)
		}
	}
	staticDir, err := resolveStaticDir(root)
	if err == nil {
		if err := copyPath(staticDir, filepath.Join(out, "dist")); err != nil {
			return fmt.Errorf("copy dist: %w", err)
		}
	}
	fmt.Fprintf(os.Stdout, "luckable package: project=%s output=%s\n", root, out)
	return nil
}

func resolveDataDir(projectRoot, flagValue string) (string, error) {
	if flagValue != "" {
		return flagValue, nil
	}
	if env := os.Getenv("LUCKABLE_DATA_DIR"); env != "" {
		return env, nil
	}
	return filepath.Join(projectRoot, "data"), nil
}

func resolveStaticDir(projectRoot string) (string, error) {
	for _, candidate := range []string{
		filepath.Join(projectRoot, "src", "dist"),
		filepath.Join(projectRoot, "dist"),
	} {
		if info, err := os.Stat(candidate); err == nil && info.IsDir() {
			return candidate, nil
		}
	}
	return "", fmt.Errorf("no dist directory found under %s (tried src/dist and dist)", projectRoot)
}

func routineTickLoop(ctx context.Context, sched *jobs.Scheduler, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			_ = sched.TickDue(ctx)
		}
	}
}

func copyPath(src, dst string) error {
	info, err := os.Stat(src)
	if err != nil {
		return err
	}
	if info.IsDir() {
		return copyDir(src, dst)
	}
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	return copyFile(src, dst)
}

func copyDir(src, dst string) error {
	return filepath.WalkDir(src, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(src, path)
		if err != nil {
			return err
		}
		target := filepath.Join(dst, rel)
		if d.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return err
		}
		return copyFile(path, target)
	})
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer func() { _ = out.Close() }()
	if _, err := io.Copy(out, in); err != nil {
		return err
	}
	return out.Close()
}

// PackageIncludePaths lists top-level paths copied by RunPackage.
func PackageIncludePaths(root string) []string {
	out := []string{"data", ".whale", "luckable.yaml"}
	if static, err := resolveStaticDir(root); err == nil {
		out = append(out, strings.TrimPrefix(static, root+string(os.PathSeparator)))
	}
	return out
}
