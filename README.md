# Ritmos

App personal de hábitos por intervalos: anotas cuándo fue la última vez y la app te dice qué toca hoy, sin rachas ni culpa.

## Cómo verla en el PC

```bash
npm install
npm start
# abrir http://localhost:8787
```

## Cómo se genera el APK

El APK se compila en GitHub Actions (no hace falta Android Studio):

1. Push a `main`.
2. Actions → **APK** → artifact `ritmos-apk`, o descargar desde **Releases**.

Para publicar una versión nueva: subir `versionCode` y `versionName` en
`android/app/build.gradle`, commit, y crear un release con el APK.

La firma viene de los secrets `KEYSTORE_BASE64` y `RITMOS_STORE_PASS`. Sin la misma
firma, Android no acepta la actualización encima de la app instalada (habría que
desinstalar y perder los datos locales).

## Datos

- Todo vive en el teléfono (`localStorage`), sin cuenta ni internet.
- Ajustes → **Exportar respaldo** genera un JSON; **Importar** lo restaura.
- El respaldo sirve también para analizar rutinas fuera del teléfono.

## Avisos

- Dos momentos al día (por defecto 18:00 Casa y 20:30 Personal), configurables.
- Se programan 14 días hacia adelante con el contenido real de cada día.
- Un aviso solo existe si ese día hay algo que toca en su grupo.
- Se reprograman al abrir o tocar la app.

## Estructura

```
www/            app web (HTML/CSS/JS, sin bundler)
  src/logica.js fechas y estados (testeado)
  src/store.js  datos + semillas + localStorage
  src/nativo.js puente Capacitor (avisos, exportar)
  src/app.js    pantallas y eventos
android/        proyecto Capacitor
tests/          pruebas de la lógica
scripts/        iconos y smoke test
```

## Pruebas

```bash
npm test               # lógica de fechas y estados
node scripts/smoke.mjs # render y acciones en jsdom
```
