package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

// Opens the launcher page in a plain window of its own (Edge comes with Windows; Chrome works too).
func openWindow(url, folder string) (<-chan struct{}, error) {
	var tries []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		if base := os.Getenv(env); base != "" {
			tries = append(tries, filepath.Join(base, `Microsoft\Edge\Application\msedge.exe`))
		}
	}
	for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
		if base := os.Getenv(env); base != "" {
			tries = append(tries, filepath.Join(base, `Google\Chrome\Application\chrome.exe`))
		}
	}
	for _, exe := range tries {
		if _, err := os.Stat(exe); err != nil {
			continue
		}
		cmd := exec.Command(exe, "--app="+url, "--user-data-dir="+filepath.Join(folder, "window"), "--window-size=1040,780",
			"--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-sync", "--disable-extensions",
			"--disable-features=msSleepingTabs,msEdgeSidebarV2,Translate")
		if cmd.Start() != nil {
			continue
		}
		done := make(chan struct{})
		go func() { _ = cmd.Wait(); close(done) }()
		return done, nil
	}
	return nil, exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}

// Windows itself refuses a second opener while the first copy runs, and lets go even if it crashes.
func lockFolder(folder string) (*os.File, error) {
	name, err := syscall.UTF16PtrFromString(filepath.Join(folder, "in-use"))
	if err != nil {
		return nil, err
	}
	h, err := syscall.CreateFile(name, syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_ALWAYS, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return nil, err
	}
	return os.NewFile(uintptr(h), "in-use"), nil
}

// "Let phones in": starts FitBal a second time as administrator (Windows asks first) just to add its firewall rule.
func askToAllowPhones() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	verb, _ := syscall.UTF16PtrFromString("runas")
	file, _ := syscall.UTF16PtrFromString(exe)
	args, _ := syscall.UTF16PtrFromString("-allow-phones")
	r, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(file)), uintptr(unsafe.Pointer(args)), 0, 0)
	if r <= 32 {
		return errors.New("Windows did not get a Yes, so nothing changed")
	}
	return nil
}

// Only this program, and only devices on the same network. Old rules for it go first, since an old "block" would win.
func allowPhones() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	for _, args := range [][]string{
		{"advfirewall", "firewall", "delete", "rule", "name=all", "dir=in", "program=" + exe},
		{"advfirewall", "firewall", "add", "rule", "name=FitBal", "dir=in", "action=allow", "program=" + exe, "protocol=TCP", "remoteip=localsubnet", "profile=any"},
	} {
		cmd := exec.Command("netsh", args...)
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		_ = cmd.Run()
	}
}

// Runs a downloaded FitBal-Setup.exe without any questions. /UPDATE makes it wait for FitBal to close and open it again.
func startSetup(path string) error { return exec.Command(path, "/S", "/UPDATE").Start() }

func tellUser(text string) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("FitBal")
	_, _, _ = syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x40)
}
