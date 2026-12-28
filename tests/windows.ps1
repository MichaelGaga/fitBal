# On a real Windows PC: installs FitBal, opens it, updates an old copy, closes it and uninstalls.
# Usage: tests/windows.ps1 -Work <build folder> -Pictures <folder> [-Live]     -Live updates from the real GitHub release.
param([string]$Work, [string]$Pictures, [switch]$Live)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory $Pictures -Force | Out-Null
$ver = (Get-Content "$PSScriptRoot/../server/version.txt" -Raw).Trim()
$dir = "$env:LOCALAPPDATA\Programs\FitBal"; $exe = "$dir\FitBal.exe"; $data = "$env:APPDATA\FitBal\fitbal-data.json"
$icons = "$([Environment]::GetFolderPath('Desktop'))\FitBal.lnk", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\FitBal.lnk"
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\FitBal"; $api = "http://127.0.0.1:5050/api"; $head = @{ "X-FitBal" = "1" }

function Say($text) { Write-Host "ok   $text" }
function Need($good, $text) { if (-not $good) { Picture "failed"; throw $text }; Say $text }
function Until($text, $seconds, [scriptblock]$test) { for ($i = 0; $i -lt $seconds * 4; $i++) { try { if (& $test) { return Say "$text (after $([math]::Round($i / 4, 1)) s)" } } catch { }; Start-Sleep -Milliseconds 250 }; Picture "failed"; throw "Waited $seconds s for: $text" }
function Picture($name) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen(0, 0, 0, 0, $bmp.Size); $bmp.Save((Join-Path $Pictures "windows-$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  } catch { Write-Host "no picture: $_" }
}
function Info { Invoke-RestMethod "$api/host/info" -TimeoutSec 3 }
function Ask($what, $body) { Invoke-RestMethod "$api/$what" -Method Post -Headers $head -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 6) -TimeoutSec 15 }
function Running { @(Get-Process FitBal -ErrorAction SilentlyContinue) }
Add-Type @"
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class Desk {
  delegate bool Each(IntPtr w, IntPtr x);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr x);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr w, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr w, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w, uint m, IntPtr a, IntPtr b);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [StructLayout(LayoutKind.Sequential)] struct Icon { public uint size; public IntPtr window; public uint id; public Guid guid; }
  [StructLayout(LayoutKind.Sequential)] public struct Box { public int left, top, right, bottom; }
  [DllImport("shell32.dll")] static extern int Shell_NotifyIconGetRect(ref Icon i, out Box b);
  public static bool TrayIcon() { // Windows itself says where the icon is
    var i = new Icon { window = FindWindow("FitBalTray", null), id = 1 }; i.size = (uint)Marshal.SizeOf(i); Box b;
    return i.window != IntPtr.Zero && Shell_NotifyIconGetRect(ref i, out b) == 0;
  }
  public static void ClickTray() { PostMessage(FindWindow("FitBalTray", null), 0x8001, (IntPtr)1, (IntPtr)0x202); }
  public static void PickInTray(int item) { PostMessage(FindWindow("FitBalTray", null), 0x111, (IntPtr)item, IntPtr.Zero); }
  public static IntPtr[] FitBal() { // Edge windows with FitBal's page in them
    var found = new List<IntPtr>();
    EnumWindows((w, x) => { var t = new StringBuilder(200); var c = new StringBuilder(200); GetWindowText(w, t, 200); GetClassName(w, c, 200);
      if (IsWindowVisible(w) && t.ToString() == "FitBal on this PC" && c.ToString().StartsWith("Chrome_WidgetWin")) found.Add(w); return true; }, IntPtr.Zero);
    return found.ToArray();
  }
}
"@
function Windows { @([Desk]::FitBal()) }
function Setup($file, $options = "/S") { $p = Start-Process $file -ArgumentList $options -PassThru -Wait; return $p.ExitCode }
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { }

# ---- install an old copy and open it the way a person does
$old = if ($Live) { "$Work\test\old-live" } else { "$Work\test\old" }
Need ((Setup "$old\FitBal-Setup.exe") -eq 0) "old copy installs"
foreach ($f in @($exe, "$dir\Uninstall.exe") + $icons) { Need (Test-Path $f) "there: $(Split-Path $f -Leaf)" }
Start-Process $icons[0]
Until "opens from the desktop icon" 30 { (Info).version -eq "0.0.1" }
Until "its own window is open" 30 { (Windows).Count -eq 1 }
$who = Ask "people" @{ name = "Alex" }
$null = Ask "changes" @{ me = $who.id; changes = @(@{ t = "set.add"; set = @{ id = "keep-me"; sid = "s1"; wk = ""; ex = "squat"; n = 12; side = "B"; eff = 6; kg = 0; at = [DateTimeOffset]::Now.ToUnixTimeMilliseconds() } }) }
$link = (Info).link
Need ($link -match "^http://\d+\.\d+\.\d+\.\d+:5050$") "shows a phone link"
Need ((Invoke-WebRequest $link -UseBasicParsing).Content -match "FitBal") "the phone link opens the app"
Start-Process $exe; Start-Sleep 5
Need ((Running).Count -eq 1 -and (Windows).Count -eq 1) "opening it twice keeps one copy and one window"

# ---- closing the window leaves it on, by the clock
function CloseWindow { foreach ($w in Windows) { $null = [Desk]::PostMessage($w, 0x10, 0, 0) } } # the X in its corner
Need ([Desk]::TrayIcon()) "its icon is by the clock"
CloseWindow
Until "the window closes" 15 { (Windows).Count -eq 0 }
Start-Sleep 4; Picture "tray"
Start-Sleep 8
Need ((Running).Count -eq 1 -and (Invoke-WebRequest $link -UseBasicParsing).StatusCode -eq 200) "phones can still use it"
[Desk]::ClickTray(); [Desk]::ClickTray()
Until "a click on the icon opens the window" 30 { (Windows).Count -eq 1 }
Start-Sleep 4
Need ((Windows).Count -eq 1) "a double click opens one window"
CloseWindow
Until "the window closes again" 15 { (Windows).Count -eq 0 }
Start-Process $icons[0]
Until "the desktop icon opens the window too" 30 { (Windows).Count -eq 1 -and (Running).Count -eq 1 }
[Desk]::PickInTray(2)
Until "Close FitBal in the icon's menu closes it all" 20 { (Running).Count -eq 0 -and (Windows).Count -eq 0 }
Start-Process $icons[0]
Until "starts again" 30 { (Info).version -eq "0.0.1" -and (Windows).Count -eq 1 }
Need ((Setup "$old\FitBal-Setup.exe") -eq 0 -and (Running).Count -eq 0) "setup closes an open copy, then replaces it"
Start-Process $icons[0]
Until "opens once more" 30 { (Info).version -eq "0.0.1" -and (Windows).Count -eq 1 }

# ---- update it
$server = $null
if (-not $Live) { # a small web server stands in for GitHub and offers the version just built
  $srv = Join-Path $env:TEMP "fitbal-github"; New-Item -ItemType Directory $srv -Force | Out-Null; Copy-Item "$Work\FitBal-Setup.exe" $srv
  $f = Get-Item "$srv\FitBal-Setup.exe"
  @{ name = "FitBal $ver - built today"; assets = @(@{ name = $f.Name; size = $f.Length; browser_download_url = "http://127.0.0.1:5399/$($f.Name)"; digest = "sha256:" + (Get-FileHash $f).Hash.ToLower() }) } | ConvertTo-Json -Depth 4 | Set-Content "$srv\release.json" -Encoding utf8NoBOM
  $server = Start-Process python -ArgumentList "-m", "http.server", "5399", "--bind", "127.0.0.1", "--directory", "`"$srv`"" -PassThru -WindowStyle Hidden
  Until "the stand-in for GitHub answers" 30 { (Invoke-RestMethod "http://127.0.0.1:5399/release.json" -TimeoutSec 3).name -match $ver }
}
$said = (Ask "host/update" @{ do = "check" }).update
Write-Host "     check says: $($said.state) $($said.version)"
Until "offers $ver" 30 { $u = (Info).update; $u.state -eq "ready" -and $u.version -eq $ver }
Start-Sleep 4; Picture "offer"
$before = (Running)[0].Id; Remove-Item $icons[0]
$null = Ask "host/update" @{ do = "install" }
Until "comes back as $ver by itself" 120 { (Info).version -eq $ver }
Until "one window, the old one is gone" 30 { (Windows).Count -eq 1 }
Need (@(Running).Count -eq 1 -and (Running)[0].Id -ne $before) "one new copy is running"
if (-not $Live) { Need ((Get-FileHash $exe).Hash -eq (Get-FileHash "$Work\FitBal.exe").Hash) "it is the file that was built" }
Need ((Get-ItemProperty $key).DisplayVersion -eq $ver) "Windows lists it as $ver"
Need ((Get-Content $data -Raw) -match "keep-me") "workouts kept"
Need (-not (Test-Path $icons[0])) "a deleted desktop icon stays deleted"
Start-Sleep 5; Picture "after-update"
Need ((Windows).Count -eq 1) "still one window"
if ($server) { Stop-Process $server.Id }

# ---- Close FitBal, and Let phones in adds its rule
$null = Ask "host/quit" @{}
Until "Close FitBal closes it all" 20 { (Running).Count -eq 0 -and (Windows).Count -eq 0 }
$p = Start-Process $exe -ArgumentList "-allow-phones" -PassThru -Wait
$rule = netsh advfirewall firewall show rule name=FitBal verbose | Out-String
Need ($rule -match "LocalSubnet" -and $rule -match "Allow" -and $rule -match [regex]::Escape($exe)) "Let phones in adds a rule for this network only"
netsh advfirewall firewall delete rule name=FitBal | Out-Null

# ---- setup and uninstall at the moment it opens, again and again, since that is when closing it is hardest
for ($n = 1; $n -le 6; $n++) {
  Start-Process $exe
  Until "on again, round $n" 30 { (Info).version -eq $ver }
  if ($n -lt 6) { Need ((Setup "$Work\FitBal-Setup.exe") -eq 0 -and (Running).Count -eq 0) "setup replaces it" }
}
$null = Setup "$dir\Uninstall.exe"
Until "uninstalls" 30 { -not (Test-Path $exe) -and -not (Test-Path $key) -and -not (Test-Path $icons[1]) }
Need (Test-Path $data) "workouts are kept after uninstalling"
Write-Host "ALL PASSED"
