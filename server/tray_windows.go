package main

import (
	"runtime"
	"syscall"
	"unsafe"
)

// The icon next to the clock. It keeps FitBal within reach while its window is closed.

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
)

const (
	wmTray     = 0x8000 + 1 // what Windows sends when the icon is used
	wmClose    = 0x0010
	wmDestroy  = 0x0002
	wmEnd      = 0x0016 // Windows is shutting down
	wmCommand  = 0x0111
	leftClick  = 0x0202
	rightClick = 0x0205
	noteClick  = 0x0405
	pickOpen   = 1
	pickClose  = 2
	trayClass  = "FitBalTray"
)

type notifyIcon struct {
	size                uint32
	window              uintptr
	id, flags, callback uint32
	icon                uintptr
	tip                 [128]uint16
	state, stateMask    uint32
	info                [256]uint16
	version             uint32
	infoTitle           [64]uint16
	infoFlags           uint32
	guid                [4]uint32
	infoIcon            uintptr
}

var _ = [1]int{}[unsafe.Sizeof(notifyIcon{})-976] // the size Windows expects; anything else does not compile

type windowClass struct {
	size, style                        uint32
	proc                               uintptr
	extra, windowExtra                 int32
	instance, icon, cursor, background uintptr
	menu, name                         *uint16
	smallIcon                          uintptr
}

type message struct {
	window         uintptr
	id             uint32
	wParam, lParam uintptr
	time           uint32
	x, y           int32
	private        uint32
}

type tray struct {
	data    notifyIcon
	created uint32 // the message Windows sends when its taskbar starts again
	open    func()
	close   func()
	ended   chan struct{}
}

func wide(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }

// startTray puts the icon up. nil means Windows would not take it, so closing the window must stop FitBal as before.
func startTray(open, close func()) *tray {
	t := &tray{open: open, close: close, ended: make(chan struct{})}
	up := make(chan bool)
	go func() {
		runtime.LockOSThread() // a window belongs to the thread that made it
		defer runtime.UnlockOSThread()
		defer func() { _ = recover() }()
		ok := t.make()
		up <- ok
		if !ok {
			return
		}
		var m message
		for {
			r, _, _ := user32.NewProc("GetMessageW").Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
			if int32(r) <= 0 {
				break
			}
			_, _, _ = user32.NewProc("DispatchMessageW").Call(uintptr(unsafe.Pointer(&m)))
		}
		t.ended <- struct{}{}
	}()
	if !<-up {
		return nil
	}
	return t
}

func (t *tray) make() bool {
	instance, _, _ := kernel32.NewProc("GetModuleHandleW").Call(0)
	metric := func(n uintptr) uintptr { r, _, _ := user32.NewProc("GetSystemMetrics").Call(n); return r }
	icon := func(size uintptr) uintptr {
		r, _, _ := user32.NewProc("LoadImageW").Call(instance, uintptr(unsafe.Pointer(wide("APP"))), 1, size, size, 0)
		return r
	}
	created, _, _ := user32.NewProc("RegisterWindowMessageW").Call(uintptr(unsafe.Pointer(wide("TaskbarCreated"))))
	t.created = uint32(created)
	class := windowClass{proc: syscall.NewCallback(t.handle), instance: instance, name: wide(trayClass)}
	class.size = uint32(unsafe.Sizeof(class))
	if r, _, _ := user32.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&class))); r == 0 {
		return false
	}
	window, _, _ := user32.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(class.name)), uintptr(unsafe.Pointer(class.name)), 0, 0, 0, 0, 0, 0, 0, instance, 0)
	if window == 0 {
		return false
	}
	t.data = notifyIcon{window: window, id: 1, flags: 1 | 2 | 4, callback: wmTray, icon: icon(metric(49)), infoIcon: icon(metric(11))}
	t.data.size = uint32(unsafe.Sizeof(t.data))
	copy(t.data.tip[:], syscall.StringToUTF16("FitBal is on"))
	if t.send(0, t.data) {
		return true
	}
	_, _, _ = user32.NewProc("DestroyWindow").Call(window)
	return false
}

// what: 0 adds the icon, 1 changes it, 2 takes it away
func (t *tray) send(what uintptr, data notifyIcon) bool {
	r, _, _ := shell32.NewProc("Shell_NotifyIconW").Call(what, uintptr(unsafe.Pointer(&data)))
	return r != 0
}

func (t *tray) handle(window, id, wParam, lParam uintptr) uintptr {
	switch uint32(id) {
	case t.created:
		t.send(0, t.data)
		return 0
	case wmTray:
		switch uint32(lParam) {
		case leftClick, noteClick:
			go t.open()
		case rightClick:
			t.menu(window)
		}
		return 0
	case wmCommand:
		switch wParam & 0xffff {
		case pickOpen:
			go t.open()
		case pickClose:
			go t.close()
		}
		return 0
	case wmEnd:
		if wParam != 0 {
			t.close()
		}
		return 0
	case wmClose:
		t.send(2, t.data)
		_, _, _ = user32.NewProc("DestroyWindow").Call(window)
		return 0
	case wmDestroy:
		_, _, _ = user32.NewProc("PostQuitMessage").Call(0)
		return 0
	}
	r, _, _ := user32.NewProc("DefWindowProcW").Call(window, id, wParam, lParam)
	return r
}

func (t *tray) menu(window uintptr) {
	menu, _, _ := user32.NewProc("CreatePopupMenu").Call()
	defer func() { _, _, _ = user32.NewProc("DestroyMenu").Call(menu) }()
	add := func(id uintptr, text string) {
		_, _, _ = user32.NewProc("AppendMenuW").Call(menu, 0, id, uintptr(unsafe.Pointer(wide(text))))
	}
	add(pickOpen, "Open FitBal")
	add(pickClose, "Close FitBal")
	_, _, _ = user32.NewProc("SetMenuDefaultItem").Call(menu, pickOpen, 0)
	var at struct{ x, y int32 }
	_, _, _ = user32.NewProc("GetCursorPos").Call(uintptr(unsafe.Pointer(&at)))
	_, _, _ = user32.NewProc("SetForegroundWindow").Call(window) // or the menu would stay up when the person clicks elsewhere
	_, _, _ = user32.NewProc("TrackPopupMenu").Call(menu, 0x0020, uintptr(at.x), uintptr(at.y), 0, window, 0)
}

// Shows a Windows notification from the icon.
func (t *tray) tell(title, text string) {
	data := t.data
	data.flags, data.infoFlags = 0x10, 4|0x20 // a note, with FitBal's own icon
	copy(data.infoTitle[:63], syscall.StringToUTF16(title))
	copy(data.info[:255], syscall.StringToUTF16(text))
	t.send(1, data)
}

func (t *tray) remove() {
	_, _, _ = user32.NewProc("PostMessageW").Call(t.data.window, wmClose, 0, 0)
	<-t.ended
}

// Brings FitBal's window to the front if it is open somewhere.
func raiseWindow() bool {
	var found uintptr
	each := syscall.NewCallback(func(window, _ uintptr) uintptr {
		var title, class [64]uint16
		_, _, _ = user32.NewProc("GetWindowTextW").Call(window, uintptr(unsafe.Pointer(&title[0])), 64)
		_, _, _ = user32.NewProc("GetClassNameW").Call(window, uintptr(unsafe.Pointer(&class[0])), 64)
		seen, _, _ := user32.NewProc("IsWindowVisible").Call(window)
		if seen != 0 && syscall.UTF16ToString(title[:]) == windowTitle && syscall.UTF16ToString(class[:]) == "Chrome_WidgetWin_1" {
			found = window
			return 0
		}
		return 1
	})
	_, _, _ = user32.NewProc("EnumWindows").Call(each, 0)
	if found == 0 {
		return false
	}
	if small, _, _ := user32.NewProc("IsIconic").Call(found); small != 0 {
		_, _, _ = user32.NewProc("ShowWindow").Call(found, 9)
	}
	_, _, _ = user32.NewProc("SetForegroundWindow").Call(found)
	return true
}
