# Git Dusted 🕸️

[English](README.md)

Las líneas que nadie toca hace tiempo se ven descoloridas. Las más antiguas tienen telarañas.

![Archivo de C# con las líneas antiguas descoloridas y con telarañas, y las recientes a todo color](media/screenshot.png)

- Al editar una línea, se limpia.
- La línea del cursor se ve sin polvo, como con una linterna.
- Al pasar el cursor del ratón se ve la antigüedad, el autor y el commit.
- La barra de estado muestra el porcentaje de polvo. Un clic lleva a la línea más antigua.

La edad sale de `git blame`, sin contar los cambios de solo espacios. Los archivos fuera de git no tienen polvo.

## Niveles

| Nivel | Días sin cambios |
| --- | --- |
| 1 | 180 |
| 2 | 365 |
| 3 | 730 |
| 4, con telarañas | 1095 |

Se cambian con `gitDusted.thresholdDays`. En un proyecto joven prueba `[1, 7, 30, 60]`.

## Desarrollo

1. `npm install`
2. Abre esta carpeta en VS Code y pulsa F5.
3. En la ventana nueva, abre un proyecto con historia en git.

`npm test` ejecuta las pruebas y `npm run package` genera el `.vsix`.
