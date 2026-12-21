; peepDPI NSIS Installer Hooks
; Aligns the 150x57 header logo image cleanly on the right side of the white MUI2 header bar.
!define MUI_HEADERIMAGE_RIGHT

; Declares the uninstaller's StrStr (StrFunc.nsh is included by the Tauri template).
${UnStrStr}

!macro PEEPDPI_REMOVE_SERVICE NAME
  nsExec::Exec '"$SYSDIR\sc.exe" stop ${NAME}'
  Pop $R0
  nsExec::Exec '"$SYSDIR\sc.exe" delete ${NAME}'
  Pop $R0
!macroend

; Removes a service only when its file sits in a peepDPI folder ("peepDPI" or
; "peepDPI Global"), which this uninstall deletes. Uses $R1 and $R2.
!macro PEEPDPI_REMOVE_OWN_SERVICE NAME
  ReadRegStr $R1 HKLM "SYSTEM\CurrentControlSet\Services\${NAME}" "ImagePath"
  ${UnStrStr} $R2 $R1 "\peepDPI"
  ${If} $R2 != ""
    !insertmacro PEEPDPI_REMOVE_SERVICE "${NAME}"
  ${EndIf}
!macroend

; On a real uninstall (not an update), removes the Windows services peepDPI installed and
; the engine copies they run from in ProgramData. "GoodbyeDPI" and the WinDivert drivers are
; only removed when they run from a peepDPI folder: they may belong to another program. A
; driver entry left pointing at a deleted file would stop every WinDivert program from
; starting until the next reboot.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    Push $R0
    Push $R1
    Push $R2
    ; The DNS service depends on the zapret service, so it stops first.
    !insertmacro PEEPDPI_REMOVE_SERVICE "peepDPI-DNS"
    !insertmacro PEEPDPI_REMOVE_SERVICE "peepDPI-zapret"
    !insertmacro PEEPDPI_REMOVE_OWN_SERVICE "GoodbyeDPI"
    ; A running driver keeps its .sys file open until it is stopped.
    !insertmacro PEEPDPI_REMOVE_OWN_SERVICE "WinDivert"
    !insertmacro PEEPDPI_REMOVE_OWN_SERVICE "WinDivert14"
    Sleep 1500
    ReadEnvStr $R1 PROGRAMDATA
    ${If} $R1 != ""
      RMDir /r /REBOOTOK "$R1\peepDPI"
    ${EndIf}
    Pop $R2
    Pop $R1
    Pop $R0
  ${EndIf}
!macroend
