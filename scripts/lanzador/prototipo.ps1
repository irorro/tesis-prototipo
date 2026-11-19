# Lanzador del prototipo para Windows: lo usan los archivos de doble clic de la raíz.
#   -Accion Abrir    levanta la red, el despliegue, el repositorio y la interfaz, y abre el navegador
#   -Accion Monitor  abre el monitor de la red (si el prototipo está apagado, lo enciende antes)
#   -Accion Detener  apaga todo lo que se levantó
# Cada servicio corre en segundo plano y escribe su salida en la carpeta registros/.
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("Abrir", "Monitor", "Detener")]
    [string]$Accion
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Raiz = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$Registros = Join-Path $Raiz "registros"
New-Item -ItemType Directory -Force $Registros | Out-Null
$Host.UI.RawUI.WindowTitle = "Prototipo blockchain con SLA - GORE Cusco"

$Puertos = [ordered]@{ Nodo = 8545; Repositorio = 3001; Interfaz = 5173; Monitor = 5174 }

function Escribir($texto, $color = "Gray") { Write-Host "  $texto" -ForegroundColor $color }

function Responde($puerto) {
    $cliente = New-Object System.Net.Sockets.TcpClient
    try {
        $intento = $cliente.BeginConnect("127.0.0.1", $puerto, $null, $null)
        return $intento.AsyncWaitHandle.WaitOne(300) -and $cliente.Connected
    } catch {
        return $false
    } finally {
        $cliente.Close()
    }
}

function Esperar($puerto, $nombre, $segundos = 90) {
    $limite = (Get-Date).AddSeconds($segundos)
    while ((Get-Date) -lt $limite) {
        if (Responde $puerto) { return }
        Start-Sleep -Milliseconds 500
    }
    throw "$nombre no respondió en el puerto $puerto. Revise registros\$($nombre.ToLower()).log"
}

function Iniciar($nombre, $script, $puerto) {
    if (Responde $puerto) {
        Escribir "$nombre ya estaba en marcha." DarkGray
        return
    }
    Escribir "Iniciando $($nombre.ToLower())..."
    $registro = Join-Path $Registros "$($nombre.ToLower()).log"
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run $script > `"$registro`" 2>&1" `
        -WorkingDirectory $Raiz -WindowStyle Hidden
    Esperar $puerto $nombre
}

function Ejecutar($descripcion, $script) {
    Escribir $descripcion
    $registro = Join-Path $Registros "$script.log"
    $proceso = Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run $script > `"$registro`" 2>&1" `
        -WorkingDirectory $Raiz -WindowStyle Hidden -Wait -PassThru
    if ($proceso.ExitCode -ne 0) { throw "Falló '$script'. Revise registros\$script.log" }
}

function Preparar {
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw "No se encontró Node.js. Instale Node.js LTS (22.13 o superior) y vuelva a intentarlo."
    }
    foreach ($carpeta in @(".", "interfaz", "monitor")) {
        if (-not (Test-Path (Join-Path $Raiz "$carpeta\node_modules"))) {
            Escribir "Instalando dependencias en '$carpeta' (solo la primera vez)..."
            $prefijo = if ($carpeta -eq ".") { "" } else { "--prefix $carpeta" }
            $proceso = Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm $prefijo ci" `
                -WorkingDirectory $Raiz -WindowStyle Hidden -Wait -PassThru
            if ($proceso.ExitCode -ne 0) { throw "No se pudieron instalar las dependencias de '$carpeta'." }
        }
    }
}

function Encender {
    Preparar
    if (Responde $Puertos.Nodo) {
        Escribir "La red local ya estaba en marcha: se conservan sus datos." DarkGray
        Iniciar "Repositorio" "repositorio" $Puertos.Repositorio
    } else {
        Iniciar "Nodo" "nodo" $Puertos.Nodo
        Ejecutar "Desplegando los contratos y registrando las obras de ejemplo..." "desplegar"
        Iniciar "Repositorio" "repositorio" $Puertos.Repositorio
        Write-Host ""
        # PROTOTIPO_DEMO=S o N responde la pregunta sin intervención (para pruebas automatizadas).
        $respuesta = if ($env:PROTOTIPO_DEMO) { $env:PROTOTIPO_DEMO } else {
            Read-Host "  ¿Cargar el escenario de demostración (contrato vigente y modificaciones)? [S/n]"
        }
        if ($respuesta -notmatch "^[nN]") {
            Ejecutar "Cargando el escenario de demostración..." "demostracion"
        }
    }
}

function Abrir($puerto) { Start-Process "http://127.0.0.1:$puerto/" }

function EsDelPrototipo($idProceso) {
    # Revisa el proceso y sus padres: el servicio puede llamarse con una ruta relativa, pero el cmd
    # que lo lanzó lleva la ruta de la carpeta del prototipo (en el archivo de registro).
    for ($nivel = 0; $nivel -lt 5 -and $idProceso; $nivel++) {
        $proceso = Get-CimInstance Win32_Process -Filter "ProcessId=$idProceso" -ErrorAction SilentlyContinue
        if (-not $proceso) { return $false }
        if ($proceso.CommandLine -like "*$Raiz*") { return $true }
        $idProceso = $proceso.ParentProcessId
    }
    return $false
}

function Detener {
    # Solo se detienen procesos lanzados desde la carpeta del prototipo: otros proyectos pueden usar
    # los mismos puertos (por ejemplo, otro Vite en 5173 sobre IPv6) y no deben cerrarse.
    $detenidos = 0
    foreach ($servicio in $Puertos.GetEnumerator()) {
        $conexiones = Get-NetTCPConnection -LocalPort $servicio.Value -State Listen -ErrorAction SilentlyContinue
        foreach ($idProceso in ($conexiones | Select-Object -ExpandProperty OwningProcess -Unique)) {
            if (-not (EsDelPrototipo $idProceso)) { continue }
            & taskkill.exe /PID $idProceso /T /F 2>$null | Out-Null
            Escribir "Se detuvo: $($servicio.Key)."
            $detenidos++
        }
    }
    if ($detenidos -eq 0) { Escribir "No había nada del prototipo en marcha." DarkGray }
}

Write-Host ""
Write-Host "  Registro verificable de contratos de obra - prototipo de tesis" -ForegroundColor Cyan
Write-Host "  Red local de prueba: sin criptomoneda real ni redes públicas." -ForegroundColor DarkGray
Write-Host ""

try {
    switch ($Accion) {
        "Abrir" {
            Encender
            Iniciar "Interfaz" "interfaz" $Puertos.Interfaz
            Abrir $Puertos.Interfaz
            Write-Host ""
            Escribir "Listo: la interfaz está en http://127.0.0.1:$($Puertos.Interfaz)" Green
            Escribir "Para ver el flujo en la red, abra 'Abrir monitor'. Para apagar todo, 'Detener prototipo'." DarkGray
        }
        "Monitor" {
            if (-not (Responde $Puertos.Nodo)) {
                Escribir "El prototipo estaba apagado: se enciende primero." Yellow
            }
            Encender
            Iniciar "Monitor" "monitor" $Puertos.Monitor
            Abrir $Puertos.Monitor
            Write-Host ""
            Escribir "Listo: el monitor está en http://127.0.0.1:$($Puertos.Monitor)" Green
        }
        "Detener" {
            Detener
            Write-Host ""
            Escribir "Prototipo apagado. La próxima vez empezará con la red vacía." Green
        }
    }
    Start-Sleep -Seconds 4
} catch {
    Write-Host ""
    Escribir "No se pudo completar: $($_.Exception.Message)" Red
    Write-Host ""
    Read-Host "  Presione Enter para cerrar"
    exit 1
}
