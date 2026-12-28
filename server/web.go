package main

// The small web server on this PC. Phones on the same Wi-Fi get the app; only this PC gets the launcher window.

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"runtime"
	"strings"
	"sync"
	"time"

	qrcode "github.com/skip2/go-qrcode"
)

//go:embed all:dist
var distFiles embed.FS

type phone struct {
	IP   string `json:"ip"`
	Kind string `json:"kind"`
	Who  string `json:"who"`
	Last int64  `json:"last"`
}

type App struct {
	store *Store
	port  int
	quit  chan struct{}
	once  sync.Once

	update updater

	mu      sync.Mutex
	sharing bool
	chosen  string // network address picked in the window, if there is more than one
	phones  map[string]*phone

	tray       bool      // the icon by the clock is up, so closing the window keeps FitBal on
	windows    int       // launcher windows open now
	windowSeen bool      // one has been open
	windowGone time.Time // when the last one closed
}

func newApp(s *Store, port int) *App {
	return &App{store: s, port: port, sharing: true, quit: make(chan struct{}), phones: map[string]*phone{}}
}
func (a *App) stop() { a.once.Do(func() { close(a.quit) }) }

func fromThisPC(r *http.Request) bool {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	return err == nil && ip != nil && ip.IsLoopback()
}

// Only answer to a plain address or this PC's own name, so a web page elsewhere cannot reach in under a made-up name.
func hostAllowed(r *http.Request) bool {
	h := r.Host
	if x, _, err := net.SplitHostPort(h); err == nil {
		h = x
	}
	h = strings.TrimSuffix(strings.ToLower(strings.Trim(h, "[]")), ".")
	if net.ParseIP(h) != nil || h == "localhost" {
		return true
	}
	name, _ := os.Hostname()
	name = strings.ToLower(name)
	return name != "" && (h == name || h == name+".local" || strings.HasPrefix(h, name+".") && !strings.Contains(strings.TrimPrefix(h, name+"."), "."))
}
func localName(r *http.Request) bool {
	h, _, err := net.SplitHostPort(r.Host)
	if err != nil {
		h = r.Host
	}
	return h == "127.0.0.1" || h == "localhost"
}

func kindOf(ua string) string {
	switch {
	case strings.Contains(ua, "iPhone"):
		return "iPhone"
	case strings.Contains(ua, "iPad"):
		return "iPad"
	case strings.Contains(ua, "Android"):
		return "Android phone"
	case strings.Contains(ua, "Macintosh"):
		return "Mac or iPad"
	}
	return "Computer"
}

func (a *App) seen(r *http.Request, who string) {
	if fromThisPC(r) {
		return
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	a.mu.Lock()
	defer a.mu.Unlock()
	p := a.phones[ip]
	if p == nil {
		if len(a.phones) > 200 {
			a.phones = map[string]*phone{}
		}
		p = &phone{IP: ip}
		a.phones[ip] = p
	}
	p.Kind, p.Last = kindOf(r.UserAgent()), time.Now().UnixMilli()
	if who != "" {
		p.Who = who
	}
}

func send(w http.ResponseWriter, v any) {
	raw, err := json.Marshal(v)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	sendRaw(w, raw)
}
func sendRaw(w http.ResponseWriter, raw []byte) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(raw)
}
func fail(w http.ResponseWriter, err error) {
	code := 400
	if errors.Is(err, errGone) {
		code = 404
	}
	var pathErr *os.PathError
	if errors.As(err, &pathErr) {
		code = 500
	}
	http.Error(w, err.Error(), code)
}
func body(w http.ResponseWriter, r *http.Request, v any) bool {
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<20)).Decode(v) != nil {
		http.Error(w, "That did not come through properly", 400)
		return false
	}
	return true
}

func (a *App) routes() http.Handler {
	mux := http.NewServeMux()
	dist, _ := fs.Sub(distFiles, "dist")
	files := http.FileServer(http.FS(dist))

	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/host" || r.URL.Path == "/host.html" {
			if !fromThisPC(r) || !localName(r) {
				http.Redirect(w, r, "/", http.StatusSeeOther)
				return
			}
			page(w, dist, "host.html")
			return
		}
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
			files.ServeHTTP(w, r)
			return
		}
		if f, err := fs.Stat(dist, strings.TrimPrefix(r.URL.Path, "/")); err == nil && !f.IsDir() && r.URL.Path != "/index.html" {
			if strings.HasSuffix(r.URL.Path, ".webmanifest") {
				w.Header().Set("Content-Type", "application/manifest+json")
			}
			files.ServeHTTP(w, r)
			return
		}
		a.seen(r, "")
		page(w, dist, "index.html")
	})

	// ---------- the phone app
	mux.HandleFunc("GET /api/people", func(w http.ResponseWriter, r *http.Request) {
		a.seen(r, "")
		send(w, map[string]any{"people": a.store.Names()})
	})
	mux.HandleFunc("POST /api/people", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ Name string }
		if !body(w, r, &in) {
			return
		}
		p, err := a.store.AddPerson(in.Name)
		if err != nil {
			fail(w, err)
			return
		}
		a.seen(r, p.Name)
		send(w, NameOnly{p.ID, p.Name})
	})
	mux.HandleFunc("GET /api/me", func(w http.ResponseWriter, r *http.Request) { a.answer(w, r, r.URL.Query().Get("id"), nil) })
	mux.HandleFunc("POST /api/changes", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Me      string
			Changes []Change
		}
		if body(w, r, &in) {
			a.answer(w, r, in.Me, in.Changes)
		}
	})

	// ---------- the launcher window, this PC only
	mux.HandleFunc("GET /api/host/info", func(w http.ResponseWriter, r *http.Request) { send(w, a.info()) })
	mux.HandleFunc("GET /api/host/qr", func(w http.ResponseWriter, r *http.Request) {
		png, err := qrcode.Encode(a.link(), qrcode.Medium, 640)
		if err != nil {
			fail(w, err)
			return
		}
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(png)
	})
	mux.HandleFunc("POST /api/host/share", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ On bool }
		if body(w, r, &in) {
			a.mu.Lock()
			a.sharing = in.On
			a.mu.Unlock()
			send(w, a.info())
		}
	})
	mux.HandleFunc("POST /api/host/address", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ IP string }
		if body(w, r, &in) {
			a.mu.Lock()
			a.chosen = in.IP
			a.mu.Unlock()
			send(w, a.info())
		}
	})
	mux.HandleFunc("POST /api/host/remove", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ ID string }
		if !body(w, r, &in) {
			return
		}
		if err := a.store.RemovePerson(in.ID); err != nil {
			fail(w, err)
			return
		}
		send(w, a.info())
	})
	mux.HandleFunc("POST /api/host/allow", func(w http.ResponseWriter, r *http.Request) {
		if err := askToAllowPhones(); err != nil {
			fail(w, err)
			return
		}
		send(w, a.info())
	})
	mux.HandleFunc("POST /api/host/quit", func(w http.ResponseWriter, r *http.Request) {
		send(w, map[string]bool{"ok": true})
		go func() { time.Sleep(300 * time.Millisecond); a.stop() }()
	})
	mux.HandleFunc("POST /api/host/update", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ Do string }
		if !body(w, r, &in) {
			return
		}
		switch in.Do {
		case "check":
			a.update.check(false)
		case "install":
			if err := a.update.install(a.stop); err != nil {
				fail(w, err)
				return
			}
		case "later":
			a.update.later()
		}
		send(w, a.info())
	})
	// Another copy of FitBal.exe asks this first, so starting it twice just shows the window again.
	mux.HandleFunc("GET /api/host/hello", func(w http.ResponseWriter, r *http.Request) {
		send(w, map[string]string{"app": "fitbal", "version": version})
	})
	// Stays open as long as the window does. This is how FitBal knows to stop when you close it.
	mux.HandleFunc("GET /api/host/window", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		a.mu.Lock()
		a.windows++
		a.windowSeen = true
		a.mu.Unlock()
		defer func() {
			a.mu.Lock()
			a.windows--
			a.windowGone = time.Now()
			a.mu.Unlock()
		}()
		tick := time.NewTicker(10 * time.Second)
		defer tick.Stop()
		for {
			if _, err := fmt.Fprint(w, "data: on\n\n"); err != nil {
				return
			}
			_ = http.NewResponseController(w).Flush()
			select {
			case <-r.Context().Done():
				return
			case <-a.quit: // tells the window to close itself
				_, _ = fmt.Fprint(w, "data: bye\n\n")
				_ = http.NewResponseController(w).Flush()
				return
			case <-tick.C:
			}
		}
	})

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if !hostAllowed(r) {
			http.Error(w, "Use the link shown in FitBal", 403)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/host/") && !(fromThisPC(r) && localName(r)) {
			http.Error(w, "Only on the PC that runs FitBal", 403)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" && r.Header.Get("X-FitBal") == "" {
			http.Error(w, "Not from FitBal", 403)
			return
		}
		a.mu.Lock()
		on := a.sharing
		a.mu.Unlock()
		if !on && !fromThisPC(r) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.WriteHeader(503)
			_, _ = w.Write([]byte(`<!doctype html><meta name="viewport" content="width=device-width"><title>FitBal</title><body style="font-family:system-ui;background:#16191D;color:#fff;display:grid;place-items:center;min-height:90vh;text-align:center"><p style="font-size:20px">Phone sharing is switched off on the PC.</p>`))
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func page(w http.ResponseWriter, dist fs.FS, name string) {
	raw, err := fs.ReadFile(dist, name)
	if err != nil {
		http.Error(w, "FitBal was packed without its screens", 500)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(raw)
}

func (a *App) answer(w http.ResponseWriter, r *http.Request, id string, changes []Change) {
	var raw []byte
	var err error
	if len(changes) > 0 {
		raw, err = a.store.Apply(id, changes)
	} else {
		raw, err = a.store.View(id)
	}
	if err != nil {
		fail(w, err)
		return
	}
	for _, n := range a.store.Names() {
		if n.ID == id {
			a.seen(r, n.Name)
		}
	}
	sendRaw(w, raw)
}

type Info struct {
	Version   string    `json:"version"`
	Link      string    `json:"link"`
	Here      string    `json:"here"`
	Address   string    `json:"address"`
	Addresses []Address `json:"addresses"`
	Sharing   bool      `json:"sharing"`
	Phones    []phone   `json:"phones"`
	People    []Summary `json:"people"`
	Folder    string    `json:"folder"`
	CanFix    bool      `json:"canFix"` // Windows only: the button that lets phones through the firewall
	Update    Update    `json:"update"`
	Tray      bool      `json:"tray"` // closing the window keeps FitBal on
}

func (a *App) address() (string, []Address) {
	list := addresses()
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, x := range list {
		if x.IP == a.chosen {
			return x.IP, list
		}
	}
	if len(list) > 0 {
		return list[0].IP, list
	}
	return "", list
}
func (a *App) link() string {
	ip, _ := a.address()
	if ip == "" {
		return ""
	}
	return fmt.Sprintf("http://%s:%d", ip, a.port)
}
func (a *App) info() Info {
	ip, list := a.address()
	in := Info{Version: version, Link: a.link(), Here: fmt.Sprintf("http://127.0.0.1:%d/", a.port), Address: ip, Addresses: list, Phones: []phone{}, People: a.store.Summaries(), Folder: a.store.dir, CanFix: runtime.GOOS == "windows", Update: a.update.state()}
	a.mu.Lock()
	defer a.mu.Unlock()
	in.Sharing, in.Tray = a.sharing, a.tray
	for _, p := range a.phones {
		in.Phones = append(in.Phones, *p)
	}
	return in
}
