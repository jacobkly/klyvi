// Package testenv points the integration tests at the local Supabase stack.
// The hosted database has a monthly cap on the data read from it, and one full
// test run can read 80 MB.
package testenv

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"

	"github.com/joho/godotenv"

	"klyvi-api/config"
)

// Load reads the local stack's settings into the environment and returns the
// repository root. They replace variables that are already set, so a shell
// with the hosted settings exported still tests locally. The TMDB key comes
// from .env.dev when nothing else sets it. The test is skipped in short mode
// and when there is no .env.local.
func Load(t testing.TB) string {
	t.Helper()
	if testing.Short() {
		t.Skip("skipping integration test in short mode")
	}
	dir, err := os.Getwd()
	if err != nil {
		t.Fatalf("getwd: %v", err)
	}
	root, err := load(dir)
	if err != nil {
		t.Skipf("no local test settings: %v", err)
	}
	return root
}

// load looks for .env.local in dir and then in each folder above it.
func load(dir string) (string, error) {
	root := dir
	for {
		if _, err := os.Stat(filepath.Join(root, config.LocalEnvFile)); err == nil {
			break
		}
		parent := filepath.Dir(root)
		if parent == root {
			return "", fmt.Errorf("%s not found above %s", config.LocalEnvFile, dir)
		}
		root = parent
	}
	if err := godotenv.Overload(filepath.Join(root, config.LocalEnvFile)); err != nil {
		return "", err
	}

	hosted, err := godotenv.Read(filepath.Join(root, ".env.dev"))
	if err != nil {
		return root, nil // tests that need TMDB skip without a key
	}
	for _, key := range []string{"TMDB_API_KEY", "TMDB_BASE_URL"} {
		if v := hosted[key]; v != "" && os.Getenv(key) == "" {
			if err := os.Setenv(key, v); err != nil {
				return "", err
			}
		}
	}
	return root, nil
}
