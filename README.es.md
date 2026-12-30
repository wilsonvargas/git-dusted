# Git Dusted 🕸️

[English](README.md)

[![CI](https://github.com/wilsonvargas/git-dusted/actions/workflows/ci.yml/badge.svg)](https://github.com/wilsonvargas/git-dusted/actions/workflows/ci.yml)

El código que nadie cambia hace tiempo tiene un icono en el margen: primero polvo, después telarañas. El código se sigue viendo a todo color.

![Archivo de C# con iconos de polvo y telarañas en el margen, junto al código antiguo](media/screenshot.png)

- Al editar una línea, se limpia.
- Una línea fina junto al código muestra dónde termina cada bloque de código antiguo.
- Al pasar el cursor del ratón se ve la antigüedad, el autor y el commit.
- La barra de estado muestra el porcentaje de polvo. Un clic lleva a la línea más antigua.

La edad sale de `git blame`, sin contar los cambios de solo espacios. Los archivos fuera de git no tienen polvo.

## Niveles

| Nivel | Icono | Días sin cambios |
| --- | --- | --- |
| 1 | Motas de polvo | 180 |
| 2 | Montoncito de polvo | 365 |
| 3 | Telaraña de esquina | 730 |
| 4 | Telaraña completa con araña | 1095 |

Antiguo no significa sin usar: git sabe cuándo cambió una línea, no si se ejecuta.

Se cambian con `gitDusted.thresholdDays`. En un proyecto joven prueba `[1, 7, 30, 60]`.

## Apariencia

- `gitDusted.icons`: iconos en el margen. Activado por defecto. Necesitan `editor.glyphMargin`, que VS Code trae activado. En una línea con icono, pon los breakpoints con F9: VS Code ignora el clic ahí.
- `gitDusted.fade`: también atenúa las líneas antiguas. Desactivado por defecto, porque VS Code también atenúa el código sin usar.
- `gitDusted.flashlight`: con la atenuación activada, muestra a todo color la línea del cursor.

## Desarrollo

1. `npm install`
2. Abre esta carpeta en VS Code y pulsa F5.
3. En la ventana nueva, abre un proyecto con historia en git.

Para colaborar, consulta [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés).

`npm test` ejecuta las pruebas y `npm run package` genera el `.vsix`.
