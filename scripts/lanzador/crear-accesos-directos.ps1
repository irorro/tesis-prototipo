# Crea en el escritorio tres accesos directos con ícono a los archivos de doble clic del prototipo.
# Se ejecuta una vez por computadora con "Crear accesos directos.cmd" (en la raíz del repositorio).
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Raiz = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Escritorio = [Environment]::GetFolderPath("Desktop")
$Iconos = "$env:SystemRoot\System32\imageres.dll"
$Shell = New-Object -ComObject WScript.Shell

$Accesos = @(
    @{ Nombre = "Prototipo - Abrir interfaz"; Archivo = "Abrir prototipo.cmd"; Icono = 20
       Descripcion = "Enciende la red local y abre la interfaz del registro de contratos de obra" },
    @{ Nombre = "Prototipo - Ver flujo en la red"; Archivo = "Abrir monitor.cmd"; Icono = 114
       Descripcion = "Abre el monitor con el flujo de transacciones del prototipo" },
    @{ Nombre = "Prototipo - Detener"; Archivo = "Detener prototipo.cmd"; Icono = 93
       Descripcion = "Apaga la red local, el repositorio, la interfaz y el monitor del prototipo" }
)

foreach ($acceso in $Accesos) {
    $ruta = Join-Path $Escritorio "$($acceso.Nombre).lnk"
    $enlace = $Shell.CreateShortcut($ruta)
    $enlace.TargetPath = Join-Path $Raiz $acceso.Archivo
    $enlace.WorkingDirectory = $Raiz
    $enlace.IconLocation = "$Iconos,$($acceso.Icono)"
    $enlace.Description = $acceso.Descripcion
    $enlace.Save()
    Write-Host "  Creado: $ruta"
}
Write-Host ""
Write-Host "  Listo. Si mueve la carpeta del prototipo, vuelva a ejecutar 'Crear accesos directos'." -ForegroundColor Green
Start-Sleep -Seconds 3
