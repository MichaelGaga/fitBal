package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// On Windows a file that another program has open cannot be replaced. A save has to outlast that.
func TestSaveWhileTheFileIsOpen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "data.json")
	if err := writeSafely(path, []byte("old")); err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	time.AfterFunc(300*time.Millisecond, func() { f.Close() })
	if err := writeSafely(path, []byte("new")); err != nil {
		t.Fatalf("the save gave up: %v", err)
	}
	if raw, _ := os.ReadFile(path); string(raw) != "new" {
		t.Fatalf("got %q", raw)
	}
}
