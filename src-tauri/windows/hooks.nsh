!macro NSIS_HOOK_POSTINSTALL
  CreateShortCut "$DESKTOP\VEIN.lnk" "$INSTDIR\vein.exe"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$DESKTOP\VEIN.lnk"
!macroend
