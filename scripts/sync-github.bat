@echo off
setlocal
rem Copie le contenu de _github vers .github, puis supprime _github (dossier d'attente).
rem Claude ne peut pas ecrire dans .github : il depose les fichiers dans _github, ce script les place.
rem Copies _github into .github, then removes _github (staging folder).
cd /d "%~dp0.."
if not exist "_github\" (
  echo Rien a copier : le dossier _github n'existe pas. / Nothing to copy: no _github folder.
  pause
  exit /b 0
)
if not exist ".github\" mkdir ".github"
robocopy "_github" ".github" /E /IS /IT /NJH /NJS /NP
if errorlevel 8 (
  echo.
  echo ERREUR pendant la copie. Rien n'a ete supprime. / COPY FAILED. Nothing was deleted.
  pause
  exit /b 1
)
echo.
echo Copie terminee vers .github / Copy done.
choice /c ON /n /m "Supprimer le dossier _github maintenant ? Delete _github now? [O=oui, N=non] "
if errorlevel 2 goto fin
rmdir /s /q "_github"
echo _github supprime. / _github removed.
:fin
echo.
echo Etape suivante : GitHub Desktop, verifier les changements, commit et push.
pause
