package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

func TestIsNewer(t *testing.T) {
	for _, c := range []struct {
		latest, current string
		want            bool
	}{
		{"0.2.1", "0.2.0", true}, {"0.10.0", "0.9.9", true}, {"1.0.0", "0.99.99", true}, {"0.2.0", "0.2.0", false},
		{"0.1.9", "0.2.0", false}, {"", "0.2.0", false}, {"rubbish", "0.2.0", false}, {"FitBal 0.3.0 - built 28-Dec-2026", "0.2.0", true}, {"1.x.3", "0.2.0", false},
	} {
		if got := isNewer(c.latest, c.current); got != c.want {
			t.Errorf("isNewer(%q, %q) = %v", c.latest, c.current, got)
		}
	}
	if _, ok := versionParts(version); !ok {
		t.Errorf("version.txt holds %q", version)
	}
}

// A stand-in for GitHub: serves one release whose setup is `file`, described as `size` bytes with fingerprint `sum`.
func github(t *testing.T, title, url string, file []byte, size int, sum string) {
	mux := http.NewServeMux()
	srv := httptest.NewServer(mux)
	if url == "" {
		url = srv.URL + "/get/" + setupName
	}
	mux.HandleFunc("/release", func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprintf(w, `{"name":%q,"assets":[{"name":%q,"browser_download_url":%q,"size":%d,"digest":%q}]}`, title, setupName, url, size, sum)
	})
	mux.HandleFunc("/get/"+setupName, func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write(file) })
	api, from := releaseAPI, downloads
	releaseAPI, downloads = srv.URL+"/release", srv.URL+"/get/"
	t.Cleanup(func() { srv.Close(); releaseAPI, downloads = api, from })
}

func settle(u *updater) Update {
	for range 400 {
		if s := u.state(); s.State != "downloading" {
			return s
		}
		time.Sleep(5 * time.Millisecond)
	}
	return u.state()
}

func TestUpdate(t *testing.T) {
	t.Setenv("TMPDIR", t.TempDir())
	t.Setenv("TEMP", t.TempDir())
	file := []byte("a new setup")
	raw := sha256.Sum256(file)
	sum := "sha256:" + hex.EncodeToString(raw[:])
	wrong := "sha256:" + hex.EncodeToString(make([]byte, 32))

	for _, c := range []struct {
		name, title, url, sum string
		size                  int
		found, end            string
	}{
		{"newer", "FitBal 99.0.0 - built today", "", sum, len(file), "ready", "installing"},
		{"changed on the way", "FitBal 99.0.0", "", wrong, len(file), "ready", "failed"},
		{"cut short", "FitBal 99.0.0", "", sum, len(file) + 5, "ready", "failed"},
		{"too long", "FitBal 99.0.0", "", sum, len(file) - 1, "ready", "failed"},
		{"same version", "FitBal " + version, "", sum, len(file), "newest", ""},
		{"older", "FitBal 0.0.1", "", sum, len(file), "newest", ""},
		{"no fingerprint", "FitBal 99.0.0", "", "", len(file), "offline", ""},
		{"from somewhere else", "FitBal 99.0.0", "https://example.com/" + setupName, sum, len(file), "offline", ""},
	} {
		t.Run(c.name, func(t *testing.T) {
			github(t, c.title, c.url, file, c.size, c.sum)
			u := &updater{}
			u.check(false)
			if got := u.state().State; got != c.found {
				t.Fatalf("found %q, want %q", got, c.found)
			}
			done := make(chan bool, 1)
			err := u.install(func() { done <- true })
			if c.end == "" {
				if err == nil {
					t.Fatal("installed something")
				}
				return
			}
			if got := settle(u).State; got != c.end {
				t.Fatalf("ended %q, want %q", got, c.end)
			}
			if c.end == "failed" {
				if u.waiting() != "" {
					t.Fatal("a bad setup would be run")
				}
				return
			}
			<-done
			if got, _ := os.ReadFile(u.waiting()); string(got) != string(file) {
				t.Fatalf("saved %q", got)
			}
			tidyUpdates()
			if _, err := os.Stat(u.waiting()); err == nil {
				t.Fatal("left behind")
			}
		})
	}
}

func TestQuietCheckOnlySpeaksUpForSomethingNew(t *testing.T) {
	github(t, "FitBal "+version, "", nil, 1, "")
	u := &updater{}
	u.check(true)
	if u.state().State != "" {
		t.Fatal(u.state())
	}
}
