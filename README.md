# Leonardo Vance: Venture Ventures 🚀💼

¡Bienvenido a **Leonardo Vance: Venture Ventures**, un videojuego de plataformas en 3D de mundo abierto y gestión financiera!

Este es un proyecto de código abierto desarrollado con el motor **Godot Engine 4**, diseñado para ser completamente jugable desde el navegador web (alojado en **GitHub Pages**) y configurable como una **Progressive Web App (PWA)** para jugar de forma nativa en dispositivos móviles.

---

## 🎮 Concepto del Juego

Encarna a **Leonardo Vance**, un joven y elegante magnate multimillonario. Esquiva la volatilidad del mercado, supera obstáculos corporativos, destruye la "burocracia" con tu maletín dorado de diseñador y adquiere propiedades flotantes para generar ingresos pasivos millonarios. ¿Tu meta final? Vencer a los tiburones de la competencia, amasar una fortuna de $10,000,000 y comprar un **Lamborghini Dorado** para apoderarte de la Bolsa de Valores Central.

---

## 🛠️ Tecnologías y Arquitectura

*   **Motor:** [Godot Engine 4 (Compatibility Renderer / WebGL 2)](https://godotengine.org/).
*   **Alojamiento:** GitHub Pages (con despliegue automático a través de GitHub Actions).
*   **PWA:** Soporte para instalación móvil nativa, modo offline y optimizaciones táctiles para iOS y Android.
*   **Estilo:** Gráficos 3D estilizados de alto rendimiento, paleta de colores HSL vibrante, y shaders dinámicos.

### Estructura del Repositorio
Para conocer a detalle la arquitectura de archivos del proyecto, la guía del tutorial y los mundos de juego, lee el **[Documento de Diseño del Juego (GDD)](file:///c:/Users/lrodr/Downloads/template%20juego/GDD.md)**.

---

## 🤝 Cómo Contribuir

¡Nos encanta recibir contribuciones! Si eres desarrollador, artista 3D, diseñador de UI, de sonido o de niveles:

1.  **Haz un Fork** del repositorio.
2.  **Clona** tu fork localmente:
    ```bash
    git clone https://github.com/tu-usuario/leonardo-vance.git
    ```
3.  **Abre Godot 4.x** (versión Standard con soporte de exportación Web) e importa el proyecto (`project.godot`).
4.  Crea una **rama de funcionalidad**:
    ```bash
    git checkout -b feature/nombre-de-tu-mecanica
    ```
5.  Realiza tus cambios y haz **Push**:
    ```bash
    git push origin feature/nombre-de-tu-mecanica
    ```
6.  Abre un **Pull Request (PR)** hacia la rama `develop` de este repositorio.

### Buenas Prácticas de Git en este Proyecto:
*   **Ramas:** Todo desarrollo se realiza en ramas `feature/` o `bugfix/` derivadas de `develop`. La rama `main` solo contiene versiones estables y probadas para despliegue.
*   **Subescenas Modulares:** Debido a la forma en que Godot guarda escenas (`.tscn`), edita componentes de forma modular para evitar conflictos de fusión (*merge conflicts*).
*   **Commits:** Usa mensajes de commit descriptivos (ej: `feat: add suitcase throwing physics`, `fix: build placement offset`).

---

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Consulta el archivo `LICENSE` para más detalles.
