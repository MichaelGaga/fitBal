// FitBal: one program that keeps your workouts on this PC and serves the app to phones on the same Wi-Fi.
package main

import (
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync/atomic"
	"time"
)

const firstPort = 5050
const windowTitle = "FitBal on this PC" // the title in host.html

type Address struct {
	IP   string `json:"ip"`
	Name string `json:"name"`
}

// This PC's addresses on the home network, the one in use first.
func addresses() []Address {
	inUse := ""
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil { // asks Windows which way out it would use; sends nothing
		inUse = c.LocalAddr().(*net.UDPAddr).IP.String()
		_ = c.Close()
	}
	out := []Address{}
	cards, _ := net.Interfaces()
	for _, card := range cards {
		if card.Flags&net.FlagUp == 0 || card.Flags&net.FlagLoopback != 0 {
			continue
		}
		list, _ := card.Addrs()
		for _, x := range list {
			n, ok := x.(*net.IPNet)
			if !ok || n.IP.To4() == nil || n.IP.IsLinkLocalUnicast() {
				continue
			}
			out = append(out, Address{IP: n.IP.String(), Name: card.Name})
		}
	}
	if len(out) == 0 { // the list of network cards could not be read, so ask for this PC's own name instead
		name, _ := os.Hostname()
		list, _ := net.LookupHost(name)
		for _, x := range append([]string{inUse}, list...) {
			if ip := net.ParseIP(x).To4(); ip != nil && !ip.IsLoopback() && !ip.IsLinkLocalUnicast() {
				out = append(out, Address{IP: x, Name: "Network"})
				break
			}
		}
	}
	score := func(a Address) int {
		name, s := strings.ToLower(a.Name), 0
		for _, v := range []string{"vethernet", "virtual", "vmware", "vbox", "docker", "wsl", "hyper-v", "loopback", "tailscale", "vpn", "zerotier"} {
			if strings.Contains(name, v) {
				s += 10
			}
		}
		if !net.ParseIP(a.IP).IsPrivate() {
			s += 5
		}
		if a.IP == inUse {
			s -= 3
		}
		return s
	}
	sort.SliceStable(out, func(i, j int) bool { return score(out[i]) < score(out[j]) })
	return out
}

// Take the usual port, or the next free one.
func listen(first int) (net.Listener, int, error) {
	var err error
	for p := first; p < first+20; p++ {
		var l net.Listener
		if l, err = net.Listen("tcp4", fmt.Sprintf("0.0.0.0:%d", p)); err == nil {
			return l, p, nil
		}
	}
	return nil, 0, err
}

// Finds a FitBal that is already on, whichever of its ports it took. 0 means none.
func alreadyRunning(first int) int {
	found := make(chan int, 20)
	for p := first; p < first+20; p++ {
		go func() {
			if answers(p) {
				found <- p
			} else {
				found <- 0
			}
		}()
	}
	for range 20 {
		if p := <-found; p != 0 {
			return p
		}
	}
	return 0
}

func answers(port int) bool {
	c := http.Client{Timeout: 900 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/host/hello", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(r.Body, 200))
	return r.StatusCode == 200 && strings.Contains(string(raw), `"fitbal"`)
}

func dataFolder() string {
	base, err := os.UserConfigDir() // on Windows: AppData\Roaming
	if err != nil {
		base = "."
	}
	return filepath.Join(base, "FitBal")
}

func main() {
	folder := flag.String("data", dataFolder(), "folder that holds the workouts")
	port := flag.Int("port", firstPort, "first port to try")
	noWindow := flag.Bool("no-window", false, "serve only, without the window")
	allow := flag.Bool("allow-phones", false, "let phones on this network through the Windows firewall, then stop")
	quit := flag.Bool("quit", false, "close the FitBal that is on now, then stop")
	flag.Parse()
	if *allow {
		allowPhones()
		return
	}

	if *quit {
		closeRunning(*port, *folder)
		return
	}

	_ = os.MkdirAll(*folder, 0o755)
	lock, err := lockFolder(*folder) // two copies must never write the same workouts
	if err != nil {
		for range 6 {
			if p := alreadyRunning(*port); p != 0 {
				if !*noWindow && !raiseWindow() {
					_, _ = openWindow(fmt.Sprintf("http://127.0.0.1:%d/host", p), *folder)
				}
				return
			}
			time.Sleep(700 * time.Millisecond)
		}
		tellUser("FitBal is already open, but it is not answering.\nClose it in Task Manager, then start it again.")
		os.Exit(1)
	}
	defer lock.Close()
	store, err := openStore(*folder)
	if err != nil {
		tellUser("FitBal could not open its data folder:\n" + err.Error())
		os.Exit(1)
	}
	l, used, err := listen(*port)
	if err != nil {
		tellUser("FitBal could not start sharing on this PC:\n" + err.Error())
		os.Exit(1)
	}
	app := newApp(store, used)
	srv := &http.Server{Handler: app.routes(), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 60 * time.Second, ErrorLog: log.New(io.Discard, "", 0)}
	go func() {
		if err := srv.Serve(l); err != http.ErrServerClosed {
			app.stop()
		}
	}()
	fmt.Println("FitBal", version, "is on:", app.link())
	if !*noWindow {
		page := fmt.Sprintf("http://127.0.0.1:%d/host", used)
		var last atomic.Int64 // a double click must not open two windows
		icon := startTray(func() {
			now := time.Now().UnixMilli()
			if !raiseWindow() && now-last.Swap(now) > 3000 {
				_, _ = openWindow(page, *folder)
			}
		}, app.stop)
		if icon != nil {
			defer icon.remove()
			app.setTray()
			go app.explainTray(icon, *folder)
		}
		closed, err := openWindow(page, *folder)
		if err != nil {
			tellUser("FitBal is on, but no browser could be opened. On this PC, go to:\n" + page)
		}
		if !app.hasTray() {
			go app.stopWithWindow(closed)
		}
		go func() { // look for a newer version now, and twice a day while the window stays open
			for wait := 3 * time.Second; ; wait = 12 * time.Hour {
				time.Sleep(wait)
				app.update.check(true)
				if u := app.update.state(); icon != nil && u.State == "ready" && !app.windowOpen() {
					icon.tell("FitBal "+u.Version+" is ready", "Click here to open FitBal, then press Update now.")
				}
			}
		}()
	}
	tidyUpdates()
	<-app.quit
	time.Sleep(200 * time.Millisecond)
	_ = srv.Close()
	store.mu.Lock() // let a save in progress finish
	if setup := app.update.waiting(); setup != "" {
		if err := startSetup(setup); err != nil { // it waits for this copy to end, puts the new one in place and opens it
			tellUser("The update could not start, so nothing has changed.\nOpen FitBal again to carry on.")
		}
	}
}

// Closes the FitBal that is on, and waits until it has let go of its files. The setup uses this.
func closeRunning(port int, folder string) {
	if p := alreadyRunning(port); p != 0 {
		req, _ := http.NewRequest("POST", fmt.Sprintf("http://127.0.0.1:%d/api/host/quit", p), strings.NewReader("{}"))
		req.Header.Set("X-FitBal", "1")
		if r, err := (&http.Client{Timeout: 3 * time.Second}).Do(req); err == nil {
			_ = r.Body.Close()
		}
	}
	for range 40 {
		if lock, err := lockFolder(folder); err == nil {
			_ = lock.Close()
			return
		}
		time.Sleep(250 * time.Millisecond)
	}
}

func (a *App) setTray()         { a.mu.Lock(); a.tray = true; a.mu.Unlock() }
func (a *App) windowOpen() bool { a.mu.Lock(); defer a.mu.Unlock(); return a.windows > 0 }
func (a *App) hasTray() bool    { a.mu.Lock(); defer a.mu.Unlock(); return a.tray }

// The first time the window is closed, a notification says that FitBal is still on and where to find it.
func (a *App) explainTray(icon *tray, folder string) {
	told := filepath.Join(folder, "tray-explained")
	if _, err := os.Stat(told); err == nil {
		return
	}
	for {
		select {
		case <-a.quit:
			return
		case <-time.After(500 * time.Millisecond):
		}
		a.mu.Lock()
		gone := a.windowSeen && a.windows == 0 && time.Since(a.windowGone) > 2*time.Second
		a.mu.Unlock()
		if gone {
			icon.tell("FitBal is still on", "Phones can keep using it. To open it again, click its icon by the clock (it may be under the ^ arrow). Right-click the icon to close FitBal.")
			_ = os.WriteFile(told, nil, 0o644)
			return
		}
	}
}

// Without an icon by the clock, closing the window stops FitBal, so nothing keeps running unseen.
// closed is told when a window of our own ends; it is nil when the page opened as a tab in a normal browser.
func (a *App) stopWithWindow(closed <-chan struct{}) {
	wait := 20 * time.Second
	if closed != nil {
		wait = 5 * time.Minute // our own window tells us itself; this is only a safety net
	}
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	var ended time.Time
	for {
		select {
		case <-a.quit:
			return
		case <-closed:
			closed, ended = nil, time.Now()
			wait = 4 * time.Second // time for the page itself to report that it is gone
		case <-tick.C:
			a.mu.Lock()
			gone := a.windowSeen && a.windows == 0 && time.Since(a.windowGone) > wait
			never := !a.windowSeen && !ended.IsZero() && time.Since(ended) > 20*time.Second
			a.mu.Unlock()
			if gone || never {
				a.stop()
				return
			}
		}
	}
}
