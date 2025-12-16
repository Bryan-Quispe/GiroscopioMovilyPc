const express = require('express');
const { exec } = require('child_process');
const app = express();
const port = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ---- ESTADO Y BLOQUEO DE LA APLICACIÓN ----
// Almacena el estado para evitar comandos duplicados
const appState = {
    isOpening: {
        excel: false,
        browser: false,
        player: false,
    },
};

const processNames = {
    excel: 'EXCEL.EXE',
    browser: 'chrome.exe',
    player: 'wmplayer.exe'
};

// ---- FUNCIONES AUXILIARES ----

// Verifica si un proceso tiene una ventana visible
const hasVisibleWindow = (processName, callback) => {
    const command = `tasklist /FI "IMAGENAME eq ${processName}" /FI "WINDOWTITLE neq N/A"`;
    exec(command, (err, stdout) => {
        const isVisible = stdout.toLowerCase().includes(processName.toLowerCase());
        callback(isVisible);
    });
};

// Cierra un proceso por su nombre
const killProcess = (processName) => {
    console.log(`Comando para cerrar ${processName} enviado.`);
    exec(`taskkill /F /IM ${processName}`, (err, stdout, stderr) => {
        if (err && !stderr.toLowerCase().includes('no se encontr')) {
            console.error(`Error al cerrar ${processName}: ${stderr}`);
        }
    });
};

// ---- MANEJO DE COMANDOS (ENDPOINT) ----

app.post('/command', (req, res) => {
    const { command } = req.body;
    console.log(`Comando recibido: ${command}`);

    const actions = {
        'open_excel': { app: 'excel', process: processNames.excel, cmd: 'start excel' },
        'open_browser': { app: 'browser', process: processNames.browser, cmd: 'start chrome "about:blank"' },
        'open_player': { app: 'player', process: processNames.player, cmd: 'start wmplayer' },
    };

    const action = actions[command];

    if (action) {
        // Si es un comando de apertura
        if (appState.isOpening[action.app]) {
            console.log(`Ignorando comando: ${action.app} ya está en proceso de apertura.`);
            return res.status(429).send('Apertura en progreso');
        }

        hasVisibleWindow(action.process, (isVisible) => {
            if (isVisible) {
                console.log(`${action.app} ya tiene una ventana visible.`);
            } else {
                console.log(`Iniciando apertura de ${action.app}...`);
                appState.isOpening[action.app] = true; // ¡BLOQUEAR!

                exec(action.cmd, (err) => {
                    console.log(`Comando de apertura para ${action.app} ejecutado.`);
                    // Esperar un momento antes de desbloquear para que la ventana aparezca
                    setTimeout(() => {
                        appState.isOpening[action.app] = false; // ¡DESBLOQUEAR!
                    }, 1500); // 1.5 segundos de gracia

                    if (err) {
                        console.error(`Error al ejecutar '${action.cmd}': ${err}`);
                    }
                });
            }
        });

    } else if (command === 'close_all') {
        console.log('Cerrando todas las aplicaciones controladas...');
        Object.values(processNames).forEach(killProcess);
    } else {
        console.log('Comando no reconocido.');
        return res.status(400).send('Comando no reconocido');
    }

    res.send('Comando procesado');
});


app.listen(port, () => {
    console.log(`Servidor final escuchando en http://localhost:${port}`);
});