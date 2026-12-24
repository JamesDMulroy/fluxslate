!macro NSIS_HOOK_PREINSTALL
  MessageBox MB_YESNO|MB_ICONQUESTION "Remove existing FluxSlate settings and data?$\n$\n\
    Choose YES for a clean install (removes saved tabs, settings, and recent files).$\n\
    Choose NO to keep your existing data." IDYES clean IDNO keep
  clean:
    RMDir /r "$APPDATA\com.summitflux.fluxslate"
    RMDir /r "$LOCALAPPDATA\com.summitflux.fluxslate"
    RMDir /r "$APPDATA\com.summitflux.fluxpad"
    RMDir /r "$LOCALAPPDATA\com.summitflux.fluxpad"
    Goto done
  keep:
  done:
!macroend
