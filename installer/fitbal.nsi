; Makes FitBal-Setup.exe. Run by ../build.sh:  makensis -DVERSION=<x.y.z> -DEXE=<FitBal.exe> -DOUT=<FitBal-Setup.exe> fitbal.nsi
; FitBal's own updates run it with /S /UPDATE: no questions, wait for FitBal to close, replace it, open it again.
Unicode true
Target amd64-unicode   ; FitBal.exe is 64-bit too
!include MUI2.nsh
!include FileFunc.nsh
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FitBal"

Name "FitBal"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\FitBal"
InstallDirRegKey HKCU "${KEY}" InstallLocation
RequestExecutionLevel user   ; just for this person, so Windows does not ask for an administrator
SetCompressor /SOLID lzma
ManifestDPIAware true
BrandingText "FitBal ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "FitBal"
VIAddVersionKey FileDescription "FitBal setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "Mike's Modding Workshop"

!define MUI_ICON fitbal.ico
!define MUI_UNICON fitbal.ico
!define MUI_WELCOMEFINISHPAGE_BITMAP side.bmp
!define MUI_WELCOMEPAGE_TITLE "Install FitBal"
!define MUI_WELCOMEPAGE_TEXT "This puts FitBal on your PC, with an icon on your desktop.$\r$\n$\r$\nPress Install to start."
!define MUI_FINISHPAGE_TITLE "FitBal is installed"
!define MUI_FINISHPAGE_TEXT "Open FitBal, then scan the code with your phone. If Windows asks about network access, press Allow."
!define MUI_FINISHPAGE_RUN "$INSTDIR\FitBal.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open FitBal now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes FitBal from your PC. Your workouts are kept, so they are there if you install it again."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English

Var Update   ; 1 when FitBal itself started this setup

Function .onInit
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  IfErrors +2
  StrCpy $Update 1
FunctionEnd

; A program that is running cannot be replaced or removed, so ask for it to be closed first.
!macro WAIT_CLOSED un
Function ${un}WaitClosed
  StrCpy $1 180            ; tries, half a second apart
  StrCmp $Update 1 again   ; FitBal is closing by itself
  IfFileExists "$INSTDIR\FitBal.exe" 0 done
  ExecWait '"$INSTDIR\FitBal.exe" -quit'
  StrCpy $1 12             ; Windows can take a moment to let go of a program that has just ended
  again:
  IfFileExists "$INSTDIR\FitBal.exe" 0 done
  ClearErrors
  FileOpen $0 "$INSTDIR\FitBal.exe" a
  IfErrors 0 free
  IntOp $1 $1 - 1
  IntCmp $1 0 late late
  Sleep 500
  Goto again
  late:
  StrCmp $Update 1 quit
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "FitBal is still on. Right-click its icon by the clock and pick Close FitBal, then press Retry." /SD IDCANCEL IDRETRY again
  quit:
  SetErrorLevel 2
  Quit
  free:
  FileClose $0
  done:
FunctionEnd
!macroend
!insertmacro WAIT_CLOSED ""
!insertmacro WAIT_CLOSED "un."

Section
  Call WaitClosed
  SetOutPath "$INSTDIR"
  File "/oname=FitBal.exe" "${EXE}"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfFileExists "$SMPROGRAMS\FitBal.lnk" 0 icons
  StrCmp $Update 1 done   ; an update leaves the icons as the person has them
  icons:
  CreateShortcut "$DESKTOP\FitBal.lnk" "$INSTDIR\FitBal.exe"
  CreateShortcut "$SMPROGRAMS\FitBal.lnk" "$INSTDIR\FitBal.exe"
  done:
  WriteRegStr HKCU "${KEY}" DisplayName "FitBal"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEY}" Publisher "Mike's Modding Workshop"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\FitBal.exe"
  WriteRegStr HKCU "${KEY}" InstallLocation "$INSTDIR"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" QuietUninstallString '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${KEY}" EstimatedSize $0
  StrCmp $Update 1 0 +2
  Exec '"$INSTDIR\FitBal.exe"'
SectionEnd

Section Uninstall
  Call un.WaitClosed
  Delete "$DESKTOP\FitBal.lnk"
  Delete "$SMPROGRAMS\FitBal.lnk"
  Delete "$INSTDIR\FitBal.exe"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
