' (c) 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
' Lance DomoCave sans fenetre noire, puis ouvre le navigateur. Argument silent : ne pas ouvrir le navigateur (demarrage avec Windows).
' Donnees : %APPDATA%\DomoCave, ou le dossier data a cote de ce fichier si portable.flag est present (version portable).
Option Explicit
Dim sh, fso, base, dataDir, port, silent, http, running, ok
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
If fso.FileExists(base & "\portable.flag") Then
  dataDir = base & "\data"
Else
  dataDir = sh.ExpandEnvironmentStrings("%APPDATA%") & "\DomoCave"
End If
If Not fso.FolderExists(dataDir) Then fso.CreateFolder dataDir

port = sh.ExpandEnvironmentStrings("%DOMOCAVE_PORT%")
If port = "%DOMOCAVE_PORT%" Or port = "" Then port = "3000"
silent = (WScript.Arguments.Count > 0)
If silent Then silent = (LCase(WScript.Arguments(0)) = "silent")

running = False
On Error Resume Next
Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
http.setTimeouts 800, 800, 800, 800
http.Open "GET", "http://127.0.0.1:" & port & "/healthz", False
http.Send
If Err.Number = 0 Then
  If http.Status = 200 Then running = True
End If
Err.Clear
On Error GoTo 0

If Not running Then
  With sh.Environment("Process")
    .Item("DATA_DIR") = dataDir
    .Item("PORT") = port
    .Item("HOST") = "0.0.0.0"
    .Item("TZ") = "Europe/Paris"
  End With
  sh.CurrentDirectory = base
  sh.Run """" & base & "\node.exe"" """ & base & "\server.js""", 0, False
  WScript.Sleep 1800
End If
If Not silent Then sh.Run "http://localhost:" & port & "/"
