; Sets $R2 to "1" when DIR holds at least one file or folder. A folder that
; exists but is empty does not count as earlier data.
!macro FLUXSLATE_DIR_HAS_DATA DIR ID
  FindFirst $R0 $R1 "${DIR}\*.*"
  StrCmp $R0 "" fs_none_${ID}
  fs_loop_${ID}:
    StrCmp $R1 "" fs_close_${ID}
    StrCmp $R1 "." fs_next_${ID}
    StrCmp $R1 ".." fs_next_${ID}
    StrCpy $R2 "1"
    Goto fs_close_${ID}
  fs_next_${ID}:
    FindNext $R0 $R1
    Goto fs_loop_${ID}
  fs_close_${ID}:
    FindClose $R0
  fs_none_${ID}:
!macroend

!macro NSIS_HOOK_PREINSTALL
  ; Ask only when earlier data exists. A silent install (/S) never shows the
  ; box and keeps the data (/SD IDNO).
  Push $R0
  Push $R1
  Push $R2
  StrCpy $R2 "0"
  !insertmacro FLUXSLATE_DIR_HAS_DATA "$APPDATA\com.summitflux.fluxslate" 1
  !insertmacro FLUXSLATE_DIR_HAS_DATA "$LOCALAPPDATA\com.summitflux.fluxslate" 2
  !insertmacro FLUXSLATE_DIR_HAS_DATA "$APPDATA\com.summitflux.fluxpad" 3
  !insertmacro FLUXSLATE_DIR_HAS_DATA "$LOCALAPPDATA\com.summitflux.fluxpad" 4
  StrCmp $R2 "1" ask done
  ask:
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Remove existing FluxSlate settings and data?$\n$\n\
    Choose YES for a clean install (removes saved tabs, settings, and recent files).$\n\
    Choose NO to keep your existing data." /SD IDNO IDYES clean IDNO done
  clean:
    RMDir /r "$APPDATA\com.summitflux.fluxslate"
    RMDir /r "$LOCALAPPDATA\com.summitflux.fluxslate"
    RMDir /r "$APPDATA\com.summitflux.fluxpad"
    RMDir /r "$LOCALAPPDATA\com.summitflux.fluxpad"
  done:
  Pop $R2
  Pop $R1
  Pop $R0
!macroend
