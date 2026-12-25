!macro NSIS_HOOK_PREINSTALL
  ; Ask only when earlier data exists. A silent install (/S) never shows the
  ; box and keeps the data (/SD IDNO).
  IfFileExists "$APPDATA\com.summitflux.fluxslate\*.*" ask 0
  IfFileExists "$LOCALAPPDATA\com.summitflux.fluxslate\*.*" ask 0
  IfFileExists "$APPDATA\com.summitflux.fluxpad\*.*" ask 0
  IfFileExists "$LOCALAPPDATA\com.summitflux.fluxpad\*.*" ask done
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
!macroend
