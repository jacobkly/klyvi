package testenv

import (
	"os"
	"path/filepath"
	"testing"
)

func writeEnv(t *testing.T, dir, name, body string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
}

// unset clears key for the test and puts the old value back after it.
func unset(t *testing.T, key string) {
	t.Helper()
	t.Setenv(key, "")
	os.Unsetenv(key)
}

// Starting the API by hand leaves the hosted settings exported in the shell.
// Tests run from that shell must still land on the local database.
func TestLoad_UsesTheLocalDatabaseEvenWithHostedSettingsExported(t *testing.T) {
	root := t.TempDir()
	writeEnv(t, root, ".env.local", "DB_HOST=127.0.0.1\n")
	writeEnv(t, root, ".env.dev", "DB_HOST=hosted.example\nTMDB_API_KEY=from-dev\nSUPABASE_SERVICE_ROLE_KEY=secret\n")
	sub := filepath.Join(root, "internal", "movies")
	if err := os.MkdirAll(sub, 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("DB_HOST", "hosted.example")
	unset(t, "TMDB_API_KEY")
	unset(t, "SUPABASE_SERVICE_ROLE_KEY")

	got, err := load(sub)
	if err != nil {
		t.Fatal(err)
	}
	if got != root {
		t.Errorf("root = %q, want %q", got, root)
	}
	if v := os.Getenv("DB_HOST"); v != "127.0.0.1" {
		t.Errorf("DB_HOST = %q, want the local database", v)
	}
	if v := os.Getenv("TMDB_API_KEY"); v != "from-dev" {
		t.Errorf("TMDB_API_KEY = %q, want the one in .env.dev", v)
	}
	if v := os.Getenv("SUPABASE_SERVICE_ROLE_KEY"); v != "" {
		t.Error("only the TMDB settings should come from .env.dev")
	}
}

// Without local settings the tests skip. They never fall back to .env.dev.
func TestLoad_NeedsTheLocalEnvFile(t *testing.T) {
	root := t.TempDir()
	writeEnv(t, root, ".env.dev", "DB_HOST=hosted.example\n")
	unset(t, "DB_HOST")

	if _, err := load(root); err == nil {
		t.Fatal("load found no .env.local and reported no error")
	}
	if v := os.Getenv("DB_HOST"); v != "" {
		t.Errorf("DB_HOST = %q, want it left unset", v)
	}
}
