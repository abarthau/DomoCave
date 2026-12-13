; © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
; Installateur Windows de DomoCave (Inno Setup 6). Construction : voir installer\build.ps1
; Prérequis de compilation : installer\build\node.exe (téléchargé par build.ps1), Inno Setup 6.
#ifndef AppVersion
  #define AppVersion "0.1.0"
#endif
#define AppName "DomoCave"

[Setup]
AppId={{B7E0F2D4-5C1A-4E7B-9D3A-DC0A5E000001}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Aymeric Barthaux-Pavlin
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=build
OutputBaseFilename=DomoCave-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=domocave.ico
UninstallDisplayIcon={app}\domocave.ico
LicenseFile=..\NOTICE.txt
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "autostart"; Description: "Démarrer DomoCave automatiquement à l'ouverture de session Windows"; GroupDescription: "Fonctionnement :"; Flags: unchecked
Name: "firewall"; Description: "Autoriser l'accès depuis le réseau local (téléphones, carte des vins des invités) - nécessite les droits administrateur"; GroupDescription: "Fonctionnement :"; Check: IsAdminInstallMode

[Files]
Source: "build\node.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\server.js"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\package.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\public\*"; DestDir: "{app}\public"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\docs\*"; DestDir: "{app}\docs"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\NOTICE.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "domocave.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "DomoCave.vbs"; DestDir: "{app}"; Flags: ignoreversion
Source: "Stop-DomoCave.cmd"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\DomoCave.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\domocave.ico"
Name: "{group}\Arrêter {#AppName}"; Filename: "{app}\Stop-DomoCave.cmd"; IconFilename: "{app}\domocave.ico"
Name: "{group}\Dossier des données"; Filename: "{userappdata}\{#AppName}"
Name: "{group}\Désinstaller {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\DomoCave.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\domocave.ico"; Tasks: desktopicon
Name: "{userstartup}\{#AppName}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\DomoCave.vbs"" silent"; WorkingDir: "{app}"; Tasks: autostart

[Run]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall add rule name=""DomoCave"" dir=in action=allow program=""{app}\node.exe"" protocol=TCP localport=3000 profile=private"; Flags: runhidden; Tasks: firewall
Filename: "{sys}\wscript.exe"; Parameters: """{app}\DomoCave.vbs"""; Description: "Lancer DomoCave"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "{app}\Stop-DomoCave.cmd"; Flags: runhidden; RunOnceId: "StopDomoCave"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""DomoCave"""; Flags: runhidden; RunOnceId: "DelFirewall"

[Messages]
french.FinishedLabel=DomoCave est installé. Vos données restent dans %APPDATA%\DomoCave : la désinstallation ne les supprime pas.
