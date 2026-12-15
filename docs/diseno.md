---
title: "Diseño"
layout: default
---

[← Volver al inicio](index.md)

# Entrega 3 · Diseño

> *Cómo se construirá el sistema: arquitectura y detalle técnico.*

> Este diseño parte de los requisitos, casos de uso y reglas de negocio del [Análisis](analisis.md). Cada decisión indica a qué requisito (RF / RNF) o regla de negocio (RN) responde. Haga clic en cualquier diagrama o pantalla para verlo en tamaño completo.

---

## 1. Arquitectura del sistema

**Estilo arquitectónico elegido:** arquitectura en capas (presentación, negocio y acceso a datos) con el patrón MVC en la capa de presentación. Es una aplicación web cliente-servidor de un solo bloque (monolítica): el navegador es el cliente y un único servidor Apache Tomcat atiende todas las peticiones.

**Diagrama de arquitectura:**

[![Diagrama de arquitectura en capas](../diagramas/arquitectura.svg)](../diagramas/arquitectura.svg)

| Capa | Componentes | Responsabilidad |
|---|---|---|
| Presentación | Filtros, Servlets (controladores) y JSP (vistas) | Recibe las peticiones del navegador, verifica la sesión y el rol, llama al servicio que corresponde y arma la pantalla de respuesta. No contiene reglas de negocio. |
| Negocio | Servicios y clases del modelo | Aplica las reglas de negocio (RN-01 a RN-11), coordina cada operación y maneja las transacciones. |
| Acceso a datos | DAO y pool de conexiones | Lee y guarda en MySQL con consultas SQL parametrizadas. Es la única capa que conoce la base de datos. |
| Datos | MySQL | Guarda la información de forma permanente y protege su consistencia con claves foráneas y restricciones. |

Cada capa solo usa a la que tiene debajo: un Servlet nunca escribe SQL y un DAO nunca decide si un socio puede llevar un libro.

**Justificación:**

- **Coincide con la tecnología elegida en la Entrega 1 (RNF-08).** JSP y Servlets se organizan naturalmente con MVC, y el grupo ya trabajó con ellos en la carrera.
- **Es lo más simple para un sistema de este tamaño.** Hay un solo cliente, una sola sede y pocos usuarios a la vez. Una arquitectura de microservicios agregaría servidores, comunicación por red y puntos de falla sin ningún beneficio para la biblioteca.
- **Funciona sin internet (RNF-05).** Todo corre en una PC de la biblioteca y, si hace falta, se usa desde otra PC de la red local.
- **Facilita las pruebas y el mantenimiento.** Las reglas de negocio se prueban sin navegador ni base de datos, y se puede cambiar una capa sin tocar las demás (por ejemplo, pasar de MySQL a MariaDB solo afecta a los DAO).
- **Las reglas viven en un solo lugar.** Como están en los servicios, la misma regla se cumple desde cualquier pantalla que la use.

---

## 2. Diagrama de clases de diseño

El diseño se presenta en dos vistas: las **clases del modelo** (los datos con los que trabaja el sistema) y las **clases por capa**, que muestran cómo viaja una operación desde la pantalla hasta la base de datos.

### 2.1 Clases del modelo

[![Diagrama de clases de diseño: modelo](../diagramas/clases-diseno-modelo.svg)](../diagramas/clases-diseno-modelo.svg)

Las clases parten del [modelo de dominio del Análisis](analisis.md), con estas decisiones de diseño:

- **Tipos concretos.** Cada atributo tiene su tipo Java; las fechas usan `LocalDate` y `LocalDateTime` (paquete `java.time`).
- **Enumeraciones para estados y roles.** `EstadoEjemplar`, `Rol` y `TipoMovimiento` impiden guardar valores inválidos y coinciden con los `ENUM` de la base de datos.
- **El stock se calcula, no se guarda.** `Libro.getStockTotal()` y `getStockDisponible()` cuentan los ejemplares del libro, así el stock nunca queda desactualizado (RF-05).
- **Códigos legibles.** `Libro.getCodigo()` arma el código visible a partir del id (`L-0012`); el código de cada ejemplar (`L-0012-02`) se genera al agregarlo (CU-03, RN-05).
- **Vencimientos y atrasos.** `Prestamo.estaVencido(hoy)` resuelve la lista de préstamos vencidos (RF-11) y `getDiasDeAtraso()` deja constancia del atraso en la devolución (CU-08, RN-11). No hace falta otra tabla: un préstamo devuelto después de su fecha límite queda en el historial del socio.
- **Reglas en el propio objeto.** `Ejemplar.estaDisponible()` aplica RN-01 y `puedeDarseDeBaja()` aplica RN-09.
- **Seguridad.** `Usuario` guarda el hash de la contraseña, nunca la contraseña (RNF-02).
- **Historial.** `Movimiento` guarda el estado anterior, el nuevo y el motivo de cada cambio (RF-15, RN-08).
- **Datos incompletos.** `Libro.datosPendientes` permite cargar tarjetas a las que les falta información (RN-06) y encontrarlas después para completarlas.
- **Bajas lógicas.** Los atributos `activo` marcan las bajas: nada se borra (RN-07).

### 2.2 Clases por capa (módulo de préstamos)

[![Diagrama de clases de diseño: capas del módulo de préstamos](../diagramas/clases-diseno-capas.svg)](../diagramas/clases-diseno-capas.svg)

El diagrama muestra el módulo de préstamos y devoluciones. Los demás módulos (catálogo, socios, usuarios y reportes) siguen exactamente la misma estructura: un Servlet, un servicio y los DAO que necesita.

| Paquete | Clases principales | Responsabilidad |
|---|---|---|
| `bibliostock.controlador` | `LoginServlet`, `CatalogoServlet`, `LibroServlet`, `EjemplarServlet`, `SocioServlet`, `PrestamoServlet`, `DevolucionServlet`, `ReporteServlet`, `UsuarioServlet`, `RespaldoServlet`, `AutenticacionFilter`, `AutorizacionFilter` | Atender las peticiones de cada módulo y elegir la vista. Los filtros controlan la sesión y el rol antes de llegar a cualquier Servlet. |
| `bibliostock.servicio` | `AutenticacionService`, `CatalogoService`, `EjemplarService`, `SocioService`, `PrestamoService`, `ReporteService`, `UsuarioService`, `ImportacionService`, `RespaldoService` | Reglas de negocio, validaciones y transacciones. |
| `bibliostock.dao` | Una interfaz por entidad (`LibroDAO`, `EjemplarDAO`, `SocioDAO`, `PrestamoDAO`, `MovimientoDAO`, `UsuarioDAO`, `ParametroDAO`, etc.), su implementación JDBC y `ConexionBD` | Consultas SQL y acceso a la base de datos. |
| `bibliostock.modelo` | `Libro`, `Ejemplar`, `Socio`, `Prestamo`, `Usuario`, `Movimiento` y las enumeraciones | Representar los datos del sistema. |

Otras decisiones:

- **Los servicios reciben sus DAO en el constructor.** En las pruebas se reemplazan por DAO simulados, sin necesidad de una base de datos.
- **`ReglaNegocioException`** indica qué regla se incumplió (por ejemplo, `RN-04`) y lleva un mensaje en español para mostrar en pantalla (RNF-09).
- **Transacciones.** Las operaciones que modifican más de una tabla (préstamo, devolución, cambio de estado de un ejemplar) se hacen en una sola transacción: se guarda todo o no se guarda nada.

---

## 3. Diseño de base de datos

**Modelo entidad-relación / diagrama físico:**

[![Modelo entidad-relación](../diagramas/modelo-er.svg)](../diagramas/modelo-er.svg)

*Notación «pata de gallo». Los campos marcados con • son obligatorios (`NOT NULL`).*

La base usa el motor **InnoDB** (transacciones y claves foráneas) y el juego de caracteres **utf8mb4** (tildes, ñ y cualquier otro carácter). Todas las claves foráneas usan `ON DELETE RESTRICT`: como los registros no se borran (RN-07), la base impide eliminar un libro con ejemplares o un socio con préstamos.

**Diccionario de datos (tablas principales):**

### Tabla: libro

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | INT | PK, AUTO_INCREMENT | Identificador interno. El código visible (`L-0012`) se arma a partir de él. |
| titulo | VARCHAR(255) | NOT NULL, índice | Título de la obra (obligatorio, RN-06). |
| isbn | VARCHAR(17) | UNIQUE, admite NULL | ISBN-10 o ISBN-13. Puede faltar en libros antiguos (RN-05). |
| anio_publicacion | SMALLINT | admite NULL | Año de edición. |
| descripcion | TEXT | admite NULL | Notas o resumen. |
| editorial_id | INT | FK → editorial.id, admite NULL | Editorial, si se conoce. |
| categoria_id | INT | NOT NULL, FK → categoria.id | Categoría temática (obligatoria, RN-06). |
| datos_pendientes | BOOLEAN | NOT NULL, DEFAULT FALSE | Marca los libros cargados desde tarjetas incompletas. |
| activo | BOOLEAN | NOT NULL, DEFAULT TRUE | Pasa a FALSE cuando el libro se da de baja (RN-07). |
| fecha_alta | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Fecha de carga en el sistema. |

### Tabla: libro_autor

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| libro_id | INT | PK, FK → libro.id | Libro. |
| autor_id | INT | PK, FK → autor.id, índice | Autor del libro. |
| orden | TINYINT | NOT NULL, DEFAULT 1 | Orden en que se muestran los autores. |

Resuelve la relación muchos a muchos entre libros y autores. Que cada libro tenga al menos un autor (RN-06) lo controla `CatalogoService` al guardar.

### Tabla: ejemplar

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | INT | PK, AUTO_INCREMENT | Identificador interno. |
| codigo | VARCHAR(20) | NOT NULL, UNIQUE | Código del ejemplar, por ejemplo `L-0012-02` (RN-05). Lo genera el sistema. |
| libro_id | INT | NOT NULL, FK → libro.id | Libro al que pertenece la copia. |
| ubicacion | VARCHAR(50) | admite NULL | Lugar en la estantería, por ejemplo «Estante A3». |
| estado | `ENUM('DISPONIBLE', 'PRESTADO', 'DANADO', 'PERDIDO', 'BAJA')` | NOT NULL, `DEFAULT 'DISPONIBLE'` | Estado actual (RF-04). |
| fecha_alta | DATE | NOT NULL | Fecha de ingreso a la biblioteca. |

Índice compuesto `(libro_id, estado)` para calcular rápido el stock total y el disponible de cada libro.

### Tabla: socio

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | INT | PK, AUTO_INCREMENT | Identificador interno. |
| ci | VARCHAR(15) | NOT NULL, UNIQUE | Cédula de identidad, sin puntos. |
| nombre | VARCHAR(80) | NOT NULL | Nombre(s). |
| apellido | VARCHAR(80) | NOT NULL, índice | Apellido(s); se usa para buscar al socio por nombre. |
| telefono | VARCHAR(30) | admite NULL | Teléfono de contacto. |
| direccion | VARCHAR(200) | admite NULL | Dirección. |
| fecha_alta | DATE | NOT NULL | Fecha de registro. |
| activo | BOOLEAN | NOT NULL, DEFAULT TRUE | Baja lógica del socio. |

### Tabla: prestamo

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | INT | PK, AUTO_INCREMENT | Número de préstamo (aparece en el comprobante). |
| ejemplar_id | INT | NOT NULL, FK → ejemplar.id | Ejemplar prestado. |
| socio_id | INT | NOT NULL, FK → socio.id | Socio que lo retira. |
| usuario_id | INT | NOT NULL, FK → usuario.id | Bibliotecario que registró el préstamo. |
| fecha_prestamo | DATE | NOT NULL | Día del préstamo. |
| fecha_limite | DATE | NOT NULL, CHECK (fecha_limite >= fecha_prestamo) | Fecha límite de devolución (RN-03). |
| fecha_devolucion | DATE | admite NULL | Vacía mientras el préstamo está activo. Si es posterior a la fecha límite, el préstamo queda registrado con atraso (RN-11). |

Índices compuestos `(socio_id, fecha_devolucion)` y `(ejemplar_id, fecha_devolucion)` para contar los préstamos activos y vencidos de un socio (RN-02, RN-04) y encontrar el préstamo activo de un ejemplar (CU-08).

### Tabla: usuario

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | INT | PK, AUTO_INCREMENT | Identificador interno. |
| nombre_usuario | VARCHAR(40) | NOT NULL, UNIQUE | Nombre con el que inicia sesión. |
| nombre | VARCHAR(120) | NOT NULL | Nombre completo de la persona. |
| hash_contrasena | CHAR(60) | NOT NULL | Hash BCrypt de la contraseña; la contraseña nunca se guarda (RNF-02). |
| rol | `ENUM('ADMINISTRADOR', 'BIBLIOTECARIO')` | NOT NULL | Define a qué funciones accede (RNF-03, RN-10). |
| activo | BOOLEAN | NOT NULL, DEFAULT TRUE | Un usuario desactivado no puede iniciar sesión (RF-13). |

### Tabla: movimiento

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| id | BIGINT | PK, AUTO_INCREMENT | Identificador interno. |
| ejemplar_id | INT | NOT NULL, FK → ejemplar.id, índice | Ejemplar afectado. |
| usuario_id | INT | NOT NULL, FK → usuario.id | Quién hizo el cambio. |
| fecha | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Momento del cambio. |
| tipo | `ENUM('ALTA', 'PRESTAMO', 'DEVOLUCION', 'CAMBIO_ESTADO', 'BAJA')` | NOT NULL | Tipo de movimiento (RF-15). |
| estado_anterior | ENUM (mismos valores que ejemplar.estado) | admite NULL | Vacío en el alta. |
| estado_nuevo | ENUM (mismos valores que ejemplar.estado) | NOT NULL | Estado después del cambio. |
| motivo | VARCHAR(255) | admite NULL | Obligatorio en bajas y cambios de estado (RN-08); lo valida el servicio. |

### Tabla: parametro

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| clave | VARCHAR(50) | PK | Nombre del parámetro. |
| valor | VARCHAR(100) | NOT NULL | Valor actual. |
| descripcion | VARCHAR(255) | admite NULL | Explicación para el administrador. |

Valores iniciales: `max_prestamos_por_socio` = 3 (RN-02), `plazo_prestamo_dias` = 7 (RN-03) y `dias_conservar_respaldos` = 30. Las reglas RN-02 y RN-03 todavía están **a validar con el cliente**; por eso se guardan como parámetros: si la biblioteca decide otros valores, se cambian sin tocar el código.

### Tablas auxiliares: categoria, editorial y autor

Las tres tienen la misma forma: `id` (INT, PK, AUTO_INCREMENT) y `nombre` (VARCHAR, NOT NULL). En `categoria` y `editorial` el nombre es único, para evitar duplicados como «Novela» y «novela». En `autor` no es único (puede haber dos autores con el mismo nombre), pero tiene índice para buscar por autor.

**Nivel de normalización alcanzado:** tercera forma normal (3FN).

- **1FN:** todos los campos guardan un solo valor. Los autores de un libro, que pueden ser varios, van en `libro_autor` y no en una lista dentro de `libro`.
- **2FN:** las tablas con clave simple la cumplen directamente. En `libro_autor`, que tiene clave compuesta, el único campo extra (`orden`) depende de la clave completa.
- **3FN:** no hay dependencias transitivas. El nombre de la editorial o de la categoría está en su propia tabla y `libro` solo guarda su id.
- **Decisión deliberada:** el stock no se guarda en `libro`, porque sería un dato derivado. Se calcula contando los ejemplares, así nunca puede contradecir a los ejemplares reales.

---

## 4. Diagramas de secuencia de diseño

Son las versiones técnicas de los flujos del Análisis: muestran las clases de la sección 2 y las consultas a la base de datos. Todas las peticiones pasan primero por `AutenticacionFilter`; para no repetirlo, solo se dibuja en el inicio de sesión.

**Iniciar sesión (CU-01) — versión técnica:**

[![Secuencia de diseño: iniciar sesión](../diagramas/secuencia-diseno-login.svg)](../diagramas/secuencia-diseno-login.svg)

`AutenticacionService` compara la contraseña con el hash guardado usando BCrypt. Si el usuario no existe o la contraseña no coincide, el mensaje es el mismo, para no revelar qué dato estaba mal. Al entrar, el sistema cambia el identificador de la sesión (evita que alguien reutilice una sesión anterior) y la sesión vence tras 30 minutos sin uso (RNF-02). Después, en cada petición, los filtros verifican que haya sesión y que el rol permita la ruta: las rutas `/admin/*` son solo para el administrador (RNF-03, RN-10).

**Registrar préstamo (CU-07) — versión técnica:**

[![Secuencia de diseño: registrar préstamo](../diagramas/secuencia-diseno-prestamo.svg)](../diagramas/secuencia-diseno-prestamo.svg)

El préstamo se hace en dos peticiones. La primera verifica al socio (préstamos vencidos y máximo permitido, RN-02 y RN-04) y sugiere la fecha límite según el parámetro de plazo (RN-03). La segunda vuelve a verificar al socio, porque la situación puede cambiar entre una pantalla y otra, y comprueba que el ejemplar esté disponible (RN-01). Las tres escrituras (préstamo, estado del ejemplar y movimiento) van en una sola transacción. Al terminar, el sistema redirige al comprobante, así actualizar la página no registra el préstamo dos veces.

**Registrar devolución (CU-08) — versión técnica:**

[![Secuencia de diseño: registrar devolución](../diagramas/secuencia-diseno-devolucion.svg)](../diagramas/secuencia-diseno-devolucion.svg)

El bibliotecario busca el préstamo activo por el código del ejemplar. Al confirmar, el servicio exige el motivo si el ejemplar vuelve dañado (RN-08), cierra el préstamo con la fecha de hoy, cambia el estado del ejemplar y registra los movimientos, todo en una transacción. Si la devolución es tardía, los días de atraso se calculan con las fechas del propio préstamo y quedan en el historial del socio, sin cobrar multas (RN-11).

---

## 5. Diseño de interfaz de usuario

Las pantallas son la versión de alta fidelidad de los [bocetos del Análisis](analisis.md). Se agregan las pantallas de inicio de sesión y de devolución. Criterios aplicados:

- **Simple para personal sin experiencia informática (RNF-04).** Letra y botones grandes (al menos 44 px de alto) y solo lo necesario en cada pantalla. Prestar y devolver se hacen en 3 pasos.
- **Navegación siempre igual.** El mismo menú en todas las pantallas, con la sección actual resaltada.
- **Colores con significado fijo.** Verde = disponible, ámbar = prestado o atención, rojo = sin stock o dañado. El color siempre va acompañado de texto, para que no dependa solo de distinguir colores.
- **En español y con fechas dd/mm/aaaa (RNF-09).**
- **Misma identidad que el sitio del proyecto.** Usa el color bordó y las mismas fuentes, que van incluidas en el sistema para que funcione sin internet (RNF-05).

**Pantalla Iniciar sesión (CU-01) — alta fidelidad:**

[![Prototipo: iniciar sesión](../diagramas/ui-login.png)](../diagramas/ui-login.png)

Pide solo usuario y contraseña. Si el personal olvida la contraseña, el administrador la restablece desde la gestión de usuarios (CU-10).

**Pantalla Buscar en el catálogo (CU-06) — alta fidelidad:**

[![Prototipo: buscar en el catálogo](../diagramas/ui-catalogo.png)](../diagramas/ui-catalogo.png)

Es la pantalla principal después de entrar. Arriba muestra los números del día, incluidos los préstamos vencidos (RF-11). El bibliotecario elige el criterio de búsqueda (RF-06) y ve, para cada libro, el stock total y los ejemplares disponibles (RF-05). Si no hay ejemplares disponibles, el botón «Prestar» se desactiva (RN-01).

**Pantalla Ficha del libro (CU-02, CU-03) — alta fidelidad:**

[![Prototipo: ficha del libro](../diagramas/ui-ficha-libro.png)](../diagramas/ui-ficha-libro.png)

Reúne los datos del libro, el stock y la lista de ejemplares con su estado. Desde aquí se agregan ejemplares, se cambia su estado o se registra la devolución de uno prestado. El historial muestra los últimos movimientos (RF-15). Un libro sin ISBN se muestra como tal, sin error (RN-05).

**Pantalla Registrar préstamo (CU-07) — alta fidelidad:**

[![Prototipo: registrar préstamo](../diagramas/ui-prestamo.png)](../diagramas/ui-prestamo.png)

Los pasos de arriba indican en qué punto está el préstamo. Al buscar al socio se ven sus préstamos activos y el cupo (1 de 3, RN-02). El ejemplar debe estar disponible (RN-01) y la fecha límite llega sugerida, pero se puede cambiar (RN-03).

**Pantalla Registrar devolución (CU-08) — alta fidelidad:**

[![Prototipo: registrar devolución](../diagramas/ui-devolucion.png)](../diagramas/ui-devolucion.png)

Al encontrar el préstamo, el sistema avisa si hay atraso y aclara que no se cobran multas (RN-11). El bibliotecario indica cómo vuelve el ejemplar; si está dañado, el motivo es obligatorio (RN-08).

**Prototipo navegable:** [melii18.github.io/ingsw1trabajo/prototipo](https://melii18.github.io/ingsw1trabajo/prototipo/)

Son las mismas pantallas, hechas en HTML y CSS con datos de ejemplo. Se puede recorrer el flujo completo: iniciar sesión, buscar, abrir la ficha, prestar y devolver. No guarda datos, y las secciones Socios y Reportes no forman parte del prototipo. El código está en la carpeta [`prototipo/`](https://github.com/Melii18/ingsw1trabajo/tree/main/prototipo).

---

## 6. Patrones de diseño aplicados

| Patrón | Dónde se aplica | Por qué |
|---|---|---|
| MVC (Modelo-Vista-Controlador) | Capa de presentación: Servlets (controlador), JSP (vista) y clases de `bibliostock.modelo` (modelo) | Separa lo que se muestra de cómo se procesa cada petición; las pantallas se pueden cambiar sin tocar el resto. Es el patrón elegido en la Entrega 1. |
| Arquitectura en capas | Toda la aplicación | Cada capa tiene una sola responsabilidad y solo usa la de abajo; facilita las pruebas y el mantenimiento. |
| DAO (Data Access Object) | `bibliostock.dao`: una interfaz por entidad con su implementación JDBC | Reúne todo el SQL en un solo lugar. Los servicios no saben qué base de datos hay detrás, y en las pruebas se usan DAO simulados. Cumple el mismo papel que el patrón Repository. |
| Capa de servicios (Service Layer) | `bibliostock.servicio` | Concentra las reglas de negocio y las transacciones: cada regla se escribe una vez y se cumple desde cualquier pantalla. |
| Filtro interceptor (Intercepting Filter) | `AutenticacionFilter` y `AutorizacionFilter` | Controla la sesión y el rol antes de cualquier Servlet, sin repetir el control en cada uno (RNF-02, RNF-03). |
| Pool de conexiones (Object Pool) | `DataSource` de Tomcat, usado por `ConexionBD` | Reutiliza conexiones abiertas en lugar de abrir una por consulta, lo que mejora el tiempo de respuesta (RNF-01). |
| Inyección de dependencias por constructor | Los servicios reciben sus DAO al crearse | Permite probar cada servicio de forma aislada (pruebas unitarias). |
| Post/Redirect/Get | Al confirmar un préstamo o una devolución | Después de guardar, el sistema redirige a otra página: si se actualiza el navegador, la operación no se repite. |

---

## 7. Diagrama de despliegue

[![Diagrama de despliegue](../diagramas/despliegue.svg)](../diagramas/despliegue.svg)

- **Un solo servidor: una PC de la biblioteca.** Tiene instalados Java 21, Apache Tomcat 10.1 (que ejecuta `bibliostock.war`) y MySQL 8.4. Alcanza con una PC de escritorio común con Windows 10/11 o Linux; se recomiendan 8 GB de RAM.
- **Clientes.** El personal usa el navegador de esa misma PC (`http://localhost:8080/bibliostock`). Si la biblioteca tiene otra computadora en la misma red, cableada o por Wi-Fi, entra con la dirección IP de la PC servidor. No hace falta internet (RNF-05).
- **Base de datos protegida.** MySQL solo acepta conexiones desde la misma PC, así que nadie puede conectarse a ella por la red. Solo la aplicación la usa.
- **Respaldos (RNF-06, RF-16).** `RespaldoService` genera una copia diaria con `mysqldump` en la carpeta de respaldos y conserva los últimos 30 días. Si la PC estuvo apagada, el respaldo se hace al iniciar el sistema. El administrador además puede generar uno en cualquier momento. Una vez por semana se copia la carpeta a un pendrive o disco externo, para no perder los datos si falla la PC; el procedimiento va en el manual de uso.
- **Instalación.** Una guía paso a paso explica cómo instalar Java, Tomcat y MySQL, crear la base con el script SQL y copiar el archivo `.war`.

---

## 8. Plan de pruebas

| Tipo de prueba | Alcance | Criterio de éxito |
|---|---|---|
| Pruebas unitarias | Servicios y clases del modelo: reglas RN-01 a RN-11, cálculo de stock, vencimientos y atrasos. Con JUnit 5 y Mockito (DAO simulados). | Cada regla tiene al menos un caso que la cumple y otro que la incumple, y todos pasan. Cobertura mínima del 70 % en el paquete `servicio` (medida con JaCoCo). |
| Pruebas de integración | DAO ↔ MySQL en una base de prueba, incluidas las transacciones de préstamo y devolución. | Todas las altas, consultas y modificaciones funcionan. Si falla un paso de una transacción, no queda nada guardado (rollback). |
| Pruebas de sistema | Casos de uso CU-01 a CU-12 en el navegador, con sus flujos principales y alternativos. | Cada flujo da el resultado descrito en su especificación del Análisis. |
| Pruebas de rendimiento | Búsqueda del catálogo con 20.000 libros de prueba cargados (RNF-01). | Resultados en menos de 2 segundos en la PC de la biblioteca. |
| Pruebas de seguridad | Acceso por rol, contraseñas y sesión (RNF-02, RNF-03). | Un bibliotecario no puede entrar a `/admin`, las contraseñas están guardadas como hash y la sesión vence a los 30 minutos sin uso. |
| Pruebas de aceptación | Buscar, prestar y devolver con el personal de la biblioteca, después de 1 hora de capacitación (RNF-04). | El personal completa cada tarea sin ayuda, en 3 pasos o menos, y el responsable de la biblioteca da su conformidad por escrito. |

**Casos de prueba principales:**

| ID | Caso | Datos de entrada | Resultado esperado |
|---|---|---|---|
| CP-01 | Iniciar sesión con datos correctos | Usuario activo y contraseña correcta | Entra al catálogo con el menú de su rol. |
| CP-02 | Iniciar sesión con contraseña incorrecta | Contraseña errónea | Mensaje «Usuario o contraseña incorrectos»; no se crea la sesión. |
| CP-03 | Prestar un ejemplar disponible | Socio habilitado y ejemplar `L-0012-02` DISPONIBLE | Préstamo creado, ejemplar en PRESTADO, stock disponible del libro con uno menos y movimiento registrado. |
| CP-04 | Prestar un ejemplar no disponible (RN-01) | Ejemplar en estado PRESTADO | El sistema rechaza el préstamo y lo explica. |
| CP-05 | Socio en el máximo de préstamos (RN-02) | Socio con 3 préstamos activos | Aviso; no permite continuar. |
| CP-06 | Socio con préstamos vencidos (RN-04) | Socio con un préstamo vencido | Aviso; no permite continuar. |
| CP-07 | Devolución fuera de plazo (RN-11) | Devolución 5 días después de la fecha límite | Préstamo cerrado y atraso de 5 días visible en el historial del socio, sin multa. |
| CP-08 | Devolución de un ejemplar dañado sin motivo (RN-08) | Estado DAÑADO y motivo vacío | El sistema pide el motivo y no registra la devolución. |
| CP-09 | Dar de baja un ejemplar prestado (RN-09) | Ejemplar PRESTADO y nuevo estado BAJA | Rechazado; solo permite declararlo PERDIDO. |
| CP-10 | Bibliotecario entra a la gestión de usuarios (RN-10) | Sesión de bibliotecario y dirección `/admin/usuarios` | Acceso denegado. |

Las pruebas unitarias y de integración se ejecutan durante el desarrollo; las de sistema, rendimiento y seguridad, antes de la entrega; y las de aceptación, en la biblioteca con su personal.

---

## 9. Stack tecnológico final

| Componente | Tecnología confirmada | Justificación final |
|---|---|---|
| Lenguaje de programación | Java 21 (versión LTS) | Se confirma la elección de la Entrega 1. Es una versión con soporte a largo plazo e incluye `java.time` para manejar fechas de préstamo y vencimiento. |
| Framework | Jakarta Servlet 6.0 y JSP 3.1 con JSTL, sobre Apache Tomcat 10.1, con patrón MVC | Se confirma. No se agrega un framework más grande (como Spring) porque el alcance no lo necesita y el grupo ya conoce Servlets y JSP. |
| Base de datos | MySQL 8.4 LTS (compatible con MariaDB), motor InnoDB, utf8mb4 | Se confirma. Es relacional, gratuita y soporta transacciones y claves foráneas, que el diseño necesita. |
| Acceso a datos | JDBC con MySQL Connector/J y el pool de conexiones de Tomcat | Las consultas son simples: no hace falta una herramienta de mapeo (ORM) y el SQL queda a la vista. |
| Seguridad | jBCrypt | Guarda las contraseñas como hash (RNF-02). |
| Importación del catálogo | Apache Commons CSV | Lee la planilla de carga inicial guardada como CSV desde Excel o LibreOffice (RF-14). |
| Construcción | Apache Maven | Maneja las librerías y genera el archivo `.war` para instalar. |
| Pruebas | JUnit 5, Mockito y JaCoCo | Herramientas del plan de pruebas (sección 8). |
| Control de versiones | Git y GitHub (este repositorio) | Ya está en uso; permite el seguimiento del trabajo por commits. |
| Diagramas | PlantUML | Los diagramas se guardan como texto y se pueden editar. Fuentes en [`diagramas/diseno.puml`](https://github.com/Melii18/ingsw1trabajo/blob/main/diagramas/diseno.puml). |
| Hosting | PC de la biblioteca, sin hosting externo | Funciona sin internet (RNF-05) y sin costo para el cliente. |

---

[← Anterior: Análisis](analisis.md)
