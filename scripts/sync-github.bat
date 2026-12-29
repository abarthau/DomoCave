@echo off
setlocal
rem Copie le contenu de _github vers .github, puis supprime _github (dossier d'attente).
rem Claude ne peut pas ecrire dans .github : il depose les fichiers dans _github, ce script les place.
rem Copies _github into .github, then removes _github (staging folder).
rem pushd (et non cd) : fonctionne aussi quand le script est lance depuis un chemin reseau \\serveur\partage (UNC)
pushd "%~dp0.." || (echo Impossible d'ouvrir le dossier du projet. / Cannot open the project folder. & pause & exit /b 1)
if not exist "_github\" (
  echo Rien a copier : le dossier _github n'existe pas. / Nothing to copy: no _github folder.
  popd
  pause
  exit /b 0
)
if not exist ".github\" mkdir ".github"
robocopy "_github" ".github" /E /IS /IT /NJH /NJS /NP
if errorlevel 8 (
  echo.
  echo ERREUR pendant la copie. Rien n'a ete supprime. / COPY FAILED. Nothing was deleted.
  popd
  pause
  exit /b 1
)
rem anciens modeles de tickets (remplaces par des formulaires .yml) / old issue templates (replaced by .yml forms)
if exist ".github\ISSUE_TEMPLATE\bug_report.md" del /q ".github\ISSUE_TEMPLATE\bug_report.md"
if exist ".github\ISSUE_TEMPLATE\feature_request.md" del /q ".github\ISSUE_TEMPLATE\feature_request.md"
if exist ".github\ISSUE_TEMPLATE\translation.yml" del /q ".github\ISSUE_TEMPLATE\translation.yml"
if exist ".github\ISSUE_TEMPLATE\documentation.yml" del /q ".github\ISSUE_TEMPLATE\documentation.yml"
echo.
echo Copie terminee vers .github / Copy done.
choice /c ON /n /m "Supprimer le dossier _github maintenant ? Delete _github now? [O=oui, N=non] "
if errorlevel 2 goto fin
rmdir /s /q "_github"
echo _github supprime. / _github removed.
:fin
echo.
popd
echo Etape suivante : GitHub Desktop, verifier les changements, commit et push.
pause
