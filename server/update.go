package main

// In-app updates: looks at this repo's Latest release, and when Update now is pressed, downloads the new
// FitBal-Setup.exe, checks it, closes FitBal and lets the setup put the new version in place and open it again.
// Workouts live in their own folder, so they are kept. Nothing is installed until Update now is pressed.

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed version.txt
var versionFile string
var version = strings.TrimSpace(versionFile)

// The build's own tests point these two at a stand-in for GitHub.
var releaseAPI = "https://api.github.com/repos/MichaelGaga/fitBal/releases/tags/latest"
var downloads = "https://github.com/MichaelGaga/fitBal/releases/download/"

const setupName = "FitBal-Setup.exe"

// What the launcher window shows. State: "" nothing to say, looking, newest, offline, ready, downloading, installing, failed.
type Update struct {
	State   string `json:"state"`
	Version string `json:"version"`
	Percent int    `json:"percent"`
}

type release struct {
	version, url, sha256 string
	size                 int64
}

type updater struct {
	mu    sync.Mutex
	now   Update
	found *release
	setup string // downloaded, checked and waiting to be run once FitBal has closed
}

func (u *updater) state() Update {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.now
}

func (u *updater) waiting() string {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.setup
}

func versionParts(s string) (out [3]int, ok bool) {
	for _, word := range strings.Fields(s) {
		p := strings.Split(strings.TrimPrefix(word, "v"), ".")
		if len(p) != 3 {
			continue
		}
		ok = true
		for i, x := range p {
			n, err := strconv.Atoi(x)
			if err != nil || n < 0 {
				ok = false
				break
			}
			out[i] = n
		}
		if ok {
			return out, true
		}
	}
	return [3]int{}, false
}

func isNewer(latest, current string) bool {
	a, okA := versionParts(latest)
	b, okB := versionParts(current)
	if !okA || !okB {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}

func get(url string, limit time.Duration) (*http.Response, error) {
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "FitBal-updater")
	r, err := (&http.Client{Timeout: limit}).Do(req)
	if err != nil {
		return nil, err
	}
	if r.StatusCode != 200 {
		_ = r.Body.Close()
		return nil, fmt.Errorf("the download page answered %d", r.StatusCode)
	}
	return r, nil
}

// The newest release: its title carries the version, and GitHub gives the setup's size and fingerprint.
func latestRelease() (*release, error) {
	r, err := get(releaseAPI, 7*time.Second)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	var in struct {
		Name   string `json:"name"`
		Assets []struct {
			Name   string `json:"name"`
			URL    string `json:"browser_download_url"`
			Size   int64  `json:"size"`
			Digest string `json:"digest"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&in); err != nil {
		return nil, err
	}
	v, ok := versionParts(in.Name)
	if !ok {
		return nil, errors.New("the release has no version")
	}
	for _, a := range in.Assets {
		sum, isSha := strings.CutPrefix(strings.ToLower(a.Digest), "sha256:")
		if a.Name == setupName && isSha && len(sum) == 64 && a.Size > 0 && strings.HasPrefix(strings.ToLower(a.URL), strings.ToLower(downloads)) {
			return &release{version: fmt.Sprintf("%d.%d.%d", v[0], v[1], v[2]), url: a.URL, sha256: sum, size: a.Size}, nil
		}
	}
	return nil, errors.New("the release has no setup")
}

// Looks for a newer version. A quiet look only speaks up when there is one.
func (u *updater) check(quiet bool) {
	u.mu.Lock()
	if s := u.now.State; s == "looking" || s == "downloading" || s == "installing" || quiet && s != "" {
		u.mu.Unlock()
		return
	}
	if !quiet {
		u.now = Update{State: "looking"}
	}
	u.mu.Unlock()
	rel, err := latestRelease()
	u.mu.Lock()
	defer u.mu.Unlock()
	if s := u.now.State; s == "downloading" || s == "installing" || quiet && s != "" {
		return
	}
	switch {
	case err == nil && isNewer(rel.version, version):
		u.found, u.now = rel, Update{State: "ready", Version: rel.version}
	case quiet:
	case err != nil:
		u.now = Update{State: "offline"}
	default:
		u.now = Update{State: "newest"}
	}
}

func (u *updater) later() {
	u.mu.Lock()
	defer u.mu.Unlock()
	if s := u.now.State; s != "downloading" && s != "installing" {
		u.now = Update{}
	}
}

// Downloads and checks the new setup, then calls done so FitBal closes. main runs the setup last of all.
func (u *updater) install(done func()) error {
	u.mu.Lock()
	rel := u.found
	if rel == nil {
		u.mu.Unlock()
		return errors.New("There is no newer version to install")
	}
	if s := u.now.State; s == "downloading" || s == "installing" {
		u.mu.Unlock()
		return nil
	}
	u.now = Update{State: "downloading", Version: rel.version}
	u.mu.Unlock()
	go func() {
		path, err := rel.download(func(percent int) {
			u.mu.Lock()
			u.now.Percent = percent
			u.mu.Unlock()
		})
		u.mu.Lock()
		if err != nil {
			u.now = Update{State: "failed", Version: rel.version}
			u.mu.Unlock()
			return
		}
		u.setup, u.now = path, Update{State: "installing", Version: rel.version, Percent: 100}
		u.mu.Unlock()
		time.Sleep(1800 * time.Millisecond) // the window reads this state, says so and closes itself
		done()
	}()
	return nil
}

func (rel *release) download(progress func(int)) (string, error) {
	r, err := get(rel.url, 15*time.Minute)
	if err != nil {
		return "", err
	}
	defer r.Body.Close()
	dir, err := os.MkdirTemp("", "FitBal-update-")
	if err != nil {
		return "", err
	}
	path := filepath.Join(dir, setupName)
	if err = rel.save(r.Body, path, progress); err != nil {
		_ = os.RemoveAll(dir)
		return "", err
	}
	return path, nil
}

func (rel *release) save(from io.Reader, path string, progress func(int)) error {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o700)
	if err != nil {
		return err
	}
	sum, done, last, buf := sha256.New(), int64(0), -1, make([]byte, 128<<10)
	from = io.LimitReader(from, rel.size+1)
	for err == nil {
		var n int
		n, err = from.Read(buf)
		if n > 0 {
			if _, e := f.Write(buf[:n]); e != nil {
				err = e
				break
			}
			sum.Write(buf[:n])
			done += int64(n)
			if p := int(min(99, done*100/rel.size)); p != last {
				last = p
				progress(p)
			}
		}
	}
	if e := f.Close(); e != nil && err == io.EOF {
		err = e
	}
	if err != io.EOF {
		return err
	}
	if done != rel.size || hex.EncodeToString(sum.Sum(nil)) != rel.sha256 {
		return errors.New("the download did not arrive whole")
	}
	return nil
}

// Clears away setups that earlier updates left in the temp folder.
func tidyUpdates() {
	old, _ := filepath.Glob(filepath.Join(os.TempDir(), "FitBal-update-*", setupName))
	for _, path := range old {
		if os.Remove(path) == nil {
			_ = os.Remove(filepath.Dir(path))
		}
	}
}
