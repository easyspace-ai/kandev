package launcher

import (
	"flag"
	"fmt"
	"os"

	"github.com/kandev/kandev/internal/design/standalone"
)

func runLuckable(argv []string) int {
	if len(argv) == 0 {
		fmt.Fprintln(os.Stderr, "Usage: kandev luckable <serve|package> [flags]")
		return 1
	}
	switch argv[0] {
	case "serve":
		return runLuckableServe(argv[1:])
	case "package":
		return runLuckablePackage(argv[1:])
	default:
		fmt.Fprintf(os.Stderr, "[kandev] unknown luckable command: %s\n", argv[0])
		return 1
	}
}

func runLuckableServe(argv []string) int {
	fs := flag.NewFlagSet("luckable serve", flag.ExitOnError)
	root := fs.String("project", ".", "project root")
	dataDir := fs.String("data-dir", "", "data directory (LUCKABLE_DATA_DIR)")
	addr := fs.String("addr", ":7777", "listen address")
	_ = fs.Parse(argv)
	if err := standalone.RunServe(standalone.ServeOptions{
		ProjectRoot: *root,
		DataDir:     *dataDir,
		Addr:        *addr,
	}); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	return 0
}

func runLuckablePackage(argv []string) int {
	fs := flag.NewFlagSet("luckable package", flag.ExitOnError)
	root := fs.String("project", ".", "project root")
	out := fs.String("output", "./dist/luckable-package", "output directory")
	_ = fs.Parse(argv)
	if err := standalone.RunPackage(standalone.PackageOptions{
		ProjectRoot: *root,
		OutputDir:   *out,
	}); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	return 0
}
