' Double-click to open Debate Desk on Windows with no console window.
' Tip: right-click this file > Send to > Desktop (create shortcut) to put it on your desktop.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
  MsgBox "Debate Desk needs Node.js. Install the LTS version from nodejs.org, then open Debate Desk again.", 48, "Debate Desk"
  sh.Run "https://nodejs.org"
  WScript.Quit
End If
If Not fso.FolderExists(dir & "\data") Then fso.CreateFolder(dir & "\data")
sh.Run "cmd /c node server.js --open >> data\server.log 2>&1", 0, False
