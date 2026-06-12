# 🐍 Analizador Léxico y Sintáctico para Python

Proyecto académico desarrollado para el curso de **Construcción de Compiladores**, enfocado en la simulación de las principales fases de un compilador para un subconjunto del lenguaje Python.

## 📖 Descripción

El sistema implementa un analizador léxico y sintáctico capaz de procesar código fuente escrito en un subconjunto de Python, generando tokens, construyendo la tabla de símbolos, detectando errores y realizando el análisis sintáctico mediante gramáticas LL(1).

Además, incorpora los elementos teóricos estudiados en la asignatura, como expresiones regulares, autómatas finitos deterministas (AFD), máquina discriminadora, gramáticas libres de contexto, notación BNF, conjuntos FIRST/FOLLOW, tabla predictiva LL(1) y árboles de análisis sintáctico.

---

## 🎯 Objetivos del Proyecto

- Simular el funcionamiento de un compilador.
- Implementar un analizador léxico para Python.
- Implementar un analizador sintáctico basado en LL(1).
- Mostrar visualmente los conceptos fundamentales de compiladores.
- Integrar teoría y práctica en una aplicación web interactiva.

---

## ⚙️ Funcionalidades

### Análisis Léxico

- Identificación de categorías léxicas.
- Reconocimiento de tokens.
- Expresiones regulares.
- Tabla de símbolos.
- Control de errores léxicos.
- Conteo de líneas analizadas.
- Visualización de autómatas finitos deterministas (AFD).
- Máquina discriminadora.

### Análisis Sintáctico

- Gramática libre de contexto.
- Notación BNF.
- Árboles de análisis sintáctico.
- Conjuntos FIRST y FOLLOW.
- Tabla predictiva LL(1).
- Simulación del análisis LL(1).
- Diagrama de Conway.
- Detección de errores sintácticos.

### Simulación de Software

- Editor de código integrado.
- Análisis en tiempo real.
- Visualización de resultados.
- Interfaz web moderna e interactiva.

---

## 🧩 Subconjunto de Python Soportado

```python
x = 10

y = (x + 3) * 2

if y > 10:
    print(y)
else:
    y = y - 1

def suma(a, b):
    return a + b

while x > 0:
    x = x - 1

for i in range(0, 5):
    print(i)
```

---

## 🏗️ Tecnologías Utilizadas

- HTML5
- CSS3
- JavaScript (Vanilla JS)

---

## 📂 Estructura del Proyecto

```text
Proyecto/

├── index.html
├── style.css
├── compiler.js
├── diagrams.js
├── assets/
│   ├── images/
│   └── screenshots/
└── README.md
```

## 🎓 Curso

Construcción de Compiladores

---

## 👨‍💻 Autor

**Sergio Gramajo Pineda**

Proyecto Final – Construcción de Compiladores

---

## 📄 Licencia

Este proyecto fue desarrollado con fines académicos y educativos.