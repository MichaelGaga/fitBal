//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
)

func openWindow(url, _ string) (<-chan struct{}, error) {
	name := "xdg-open"
	if runtime.GOOS == "darwin" {
		name = "open"
	}
	return nil, exec.Command(name, url).Start()
}

func lockFolder(folder string) (*os.File, error) {
	f, err := os.OpenFile(filepath.Join(folder, "in-use"), os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return nil, err
	}
	if err := syscall.Flock(int(f.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		_ = f.Close()
		return nil, err
	}
	return f, nil
}

func askToAllowPhones() error { return nil }
func allowPhones()            {}

func startSetup(path string) error { return exec.Command(path, "/S", "/UPDATE").Start() }

func tellUser(text string) { fmt.Println(text) }
