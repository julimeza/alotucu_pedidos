# A Lo Tucu Delivery — versión 2.1.1, lista para publicar

Aplicación web responsive (celular, tablet y PC), con PWA instalable opcionalmente para el dueño. **No necesita WhatsApp Business, ni aplicaciones para los clientes, ni cuenta para comprar.** No incluye gastos, caja, estadísticas ni módulos financieros.

## Novedad 2.1.1: ingredientes sin duplicados y alta desde Disponibilidad

- Un único control de stock agrupa Tomate/Tomates, Huevo/Huevos/Huevo frito/Huevos fritos y Papas/Papas fritas. Agotar o reactivar el control afecta a todos los platos que usan cualquiera de esos nombres. Se mantiene el texto de cada receta y su precio. Los quesos distintos, las carnes distintas y Salsa/Salsita se mantienen separados porque pueden ser insumos distintos.
- Desde Disponibilidad → + Ingrediente, escribí el nombre y, si corresponde, marcalo como agotado. En Asociar a comidas se pueden seleccionar los platos en que se usa. Queda como opcional; si es indispensable, marcalo desde Productos → Editar. Si no seleccionás platos, el ingrediente permanece guardado para usarlo después. No se admite agregar dos veces el mismo ingrediente ni una variante equivalente.
- **Para actualizar la instalación actual:** descomprimí el ZIP y copiá los archivos dentro de la carpeta/repo existente. Subí los archivos (no el ZIP) con Commit changes a la rama main de GitHub. Esperá Published en Netlify → Deploys y abrí la aplicación. No se necesita ejecutar SQL ni cambiar configuraciones de Supabase o Netlify: las nuevas opciones se guardan dentro del catálogo JSON existente. No uses Restaurar carta original, porque perderías los cambios personalizados.
- El flujo de pedidos por WhatsApp se mantiene sin modificaciones. El aviso “Powered by Netlify” depende del plan y de la configuración de Netlify; desactivá la opción en Project configuration → General si figura habilitada.

## Novedad 2.1.0: disponibilidad de ingredientes sin bloquear los platos

- En Disponibilidad, marcar Cheddar, Bacon, Huevo, Verduras, Mayonesa, etc. como agotados no agota los productos en los que son opcionales. La carta y el formulario avisan que se preparan sin ellos, y el pedido de WhatsApp los indica como agotados. Los agregados agotados se muestran desactivados.
- Si falta un ingrediente indispensable, como Molida en los sanguches de molida, el plato no se puede pedir. Desde Productos → Editar → Ingredientes indispensables, el dueño elige cuáles bloquean cada plato. El sistema reconoce de forma predeterminada la carne principal de sanguches, hamburguesas y mexicanos, las papas de las porciones y el fiambre/carne principal de los triples de miga. Las demás recetas son configurables; las pizzas no tienen ningún ingrediente indispensable por defecto.
- Si el stock cambia mientras un cliente está preparando el pedido, el servidor verifica los ingredientes antes de guardarlo y solicita editar el carrito si hay un cambio sin confirmar. Los precios permanecen iguales.
- Para los platos sin listado original de ingredientes (milanesa napo, matambre), marcá el producto agotado directamente o incorporá los ingredientes reales y marcá los indispensables.
- **Actualización de un sistema instalado:** copiá los archivos de esta versión en el repositorio GitHub existente y publicá los cambios en la rama main. Netlify volverá a desplegar el proyecto. No crees otro proyecto, no ejecutes SQL, no restaures la carta ni cambies variables de entorno. Se conservan los precios y catálogo existentes, los pedidos, las contraseñas y el mismo enlace. En la aplicación instalada, cerrá y abrí de nuevo con internet para actualizar.
- El cartel “Powered by Netlify” se controla en Project configuration → General → Powered by Netlify badge. Si la opción no está habilitada en el plan gratuito, el visitante puede ocultarlo solamente en su navegador desde el cartel, con “Hide this badge”.

## Novedad 2.0.9: publicación gratuita con Netlify y Supabase

El proyecto incluye configuración nativa de Netlify (netlify.toml, funciones y versión Node 22). Conserva la compatibilidad con Vercel, pero para uso comercial sin costo fijo, usá Netlify Free, dentro de su límite mensual de créditos, y Supabase Free. No se requieren cambios en las tablas respecto de 2.0.8. En el panel, las actualizaciones periódicas se suspenden cuando la pestaña no está visible, para evitar solicitudes innecesarias, y se actualiza al volver a verla. El acceso de Windows acepta el dominio de Netlify.

## Novedad 2.0.8: acceso al sistema online

Se quitaron los botones y avisos de copia de mensajes de WhatsApp. Se mantiene la apertura directa de WhatsApp Web en computadora y WhatsApp normal en celular. El archivo **alotucu.bat** abre el panel real en Windows: al usarlo por primera vez, ingresá el enlace HTTPS publicado en Netlify o Vercel. Lo guarda en esta computadora, no contiene contraseñas y no inicia un servidor local en el modo online. Para cambiar el enlace, ejecutá `alotucu.bat configurar`. Si todavía no publicaste, podés ejecutar `alotucu.bat local` o `npm run dev` para trabajar localmente. En celulares y tablets instalá desde el navegador con el enlace del panel publicado, no desde el BAT.

## Novedad 2.0.7: compatibilidad con emojis y efectivo más simple

En computadoras, los mensajes dirigidos a un número abren directamente WhatsApp Web, sin pasar por la redirección que puede convertir emojis en el símbolo de reemplazo. En celulares se mantiene el enlace a WhatsApp habitual.  Puede ser necesario vincular WhatsApp Web la primera vez.

El campo para confirmar efectivo aparece abierto solo si faltó indicar monto o si no alcanza. Si alcanza, se ve una línea con efectivo y vuelto; Editar permite cambiarlo si es necesario. Cuando el envío todavía no tiene precio, se muestra solo el monto indicado. Si falta efectivo o no se conoce el monto, la pregunta «¿CON CUÁNTO VAS A PAGAR EN EFECTIVO?» aparece sola, en negrita, al final del mensaje, sin despedidas posteriores. No cambia el flujo de envío ni la base de datos.

## Novedad 2.0.6: efectivo y vuelto con envío

El efectivo indicado por el cliente es provisional mientras falta cotizar el envío. Una vez guardado el costo real, el panel y el mensaje de WhatsApp avisan si el monto no alcanza, indican cuánto falta y preguntan con cuánto pagará el cliente. El local puede guardar el nuevo monto confirmado: el sistema calcula el vuelto o indica que paga justo. Si no se indicó efectivo, el mensaje lo consulta. Los importes inferiores al subtotal (o al total, al actualizar un pedido ya cotizado) se rechazan; el monto puede dejarse en blanco si todavía se desconoce. No es un módulo de caja y no modifica el precio del pedido. No requiere cambios en Supabase respecto a la versión 2.0.5.

## Novedad 2.0.5: pedidos numerados y confirmaciones del local con emojis y resumen

Los mensajes de WhatsApp del local ahora tienen encabezados, espacios y emojis relacionados. La confirmación incluye productos, cantidades, importes, subtotal, envío o retiro, total y forma de pago. También se mejoraron los avisos de pago recibido, cadete en camino, retiro y enlace de la carta. El envío de cada mensaje sigue siendo manual mediante WhatsApp común.

Los pedidos reciben números consecutivos (Pedido 1, Pedido 2, etc.) asignados al guardar, tanto en los mensajes como en el panel. La numeración continúa al reiniciar o quitar pedidos. No se muestran los UUID internos. Si existían pedidos anteriores, se numeran los conservados en orden cronológico. Para actualizar una base Supabase existente, ejecutá primero el nuevo **supabase.sql** completo en SQL Editor (no elimina datos); después desplegá los archivos en Vercel.

## Novedad 2.0.4: mensajes más claros en WhatsApp

Cada producto aparece con cantidad, presentación y precio de una sola vez. Cada ingrediente o aderezo que se quita lleva su propio «sin» (ej.: Sin verduras, sin mayonesa, sin huevo). Debajo se muestran solo los cambios elegidos (ingredientes/aderezos a quitar, ají, agregados y nota); se distinguen las unidades cuando tienen preparaciones diferentes. Se agrupan los datos del cliente, entrega y forma de pago, y el total o subtotal queda al final. No se inventan ni se eliminan indicaciones; una nota exactamente repetida en una opción elegida se muestra una sola vez. El formato del efectivo numérico usa pesos argentinos. No se cambiaron la carta, el panel ni la base de datos.

## Novedad 2.0.2: enlace del menú online en el inicio

En el panel del dueño, arriba de las secciones, aparece **Enlace de pedidos para clientes**. Cuando accedés desde el dominio HTTPS de producción, el campo muestra ese mismo enlace público, sin ?admin=1, y los botones Copiar enlace y Compartir por WhatsApp. Los clientes ven la carta actualizada desde ese enlace, sin instalar nada. Abrí el panel desde el enlace de producción de Netlify o Vercel, no desde una vista previa privada. En modo de prueba local solo se muestra el enlace de prueba con una advertencia (no está disponible en internet).

## Corrección 2.0.1 del carrito

Se corrigió el error al abrir por primera vez el formulario de un producto (Cannot read properties of null, reading variantId). No se modificaron el diseño, los productos, los precios ni la base de datos. Para actualizar una instalación 2.0.0, alcanza con reemplazar public/app.js, public/index.html y public/sw.js, reiniciar la prueba local y recargar con Ctrl+F5. También podés usar el ZIP completo en una carpeta nueva; conservá tus datos si ya tenías cambios. No hace falta restaurar la carta.

## Actualizar desde la primera versión

- Si aún no lo publicaste, usá esta carpeta nueva para probar e instalar.
- Si ya lo publicaste, reemplazá los archivos del repositorio por los de este ZIP, **sin eliminar el proyecto Supabase, las tablas ni las variables de Vercel**. Después desplegá la actualización.
- Los pedidos guardados, la contraseña y los datos del negocio se conservan. Una carta de la primera versión sin cambios de contenido se actualiza automáticamente a la carta original corregida; también se conservan las disponibilidades y los datos del local.
- Si habías modificado los productos, precios o agregados, se conserva esa carta para no perder tus cambios. Para instalar exactamente la carta original revisada, ingresá como dueño a **Productos → Restaurar carta original**. El botón pide confirmación y reemplaza productos, precios, ingredientes, agregados y agotados; mantiene pedidos, contraseñas y configuración del local.
- Si la carta no muestra los cambios enseguida, recargá la página. La versión nueva del carrito no reutiliza personalizaciones de la versión anterior.

## 1. Probar en tu computadora (Windows)

1. Descomprimí el ZIP en una carpeta, por ejemplo `C:\Proyectos\ALoTucu`.
2. Necesitás Node.js 22 o superior. Si no lo tenés: https://nodejs.org/
3. Desde la terminal de VS Code o PowerShell, ejecutá `.\alotucu.bat local` o `npm run dev`.
4. Carta: http://localhost:5173/
5. Panel: http://localhost:5173/?admin=1
6. En la prueba local se usan credenciales de desarrollo independientes de las de producción. Cambiá ambas desde el panel antes de usar el sistema.

La prueba local utiliza un archivo privado `.local-data.json` para guardar cambios. No se comparte con otros dispositivos ni con el sistema publicado; no subas ese archivo a GitHub. No hace falta instalar dependencias. No uses el modo local como servidor público.

## 2. Publicar el sistema real (se hace una sola vez)

Usaremos Supabase (PostgreSQL) y Netlify con un repositorio privado de GitHub. Vercel queda como opción para un plan apto para uso comercial. No hace falta tener encendida la computadora del negocio ni instalar PostgreSQL en el celular.

### A. Preparar la base de datos

1. Entrá a https://supabase.com/dashboard e iniciá sesión.
2. Creá un proyecto exclusivamente para A Lo Tucu. Guardá con seguridad la contraseña de base de datos que te solicite.
3. En SQL Editor, creá una consulta nueva.
4. Abrí el archivo **supabase.sql** del proyecto, copiá todo su contenido, pegalo en el editor y ejecutalo con Run.
5. En el panel del proyecto buscá la URL del proyecto (por ejemplo `https://xxxxxxxx.supabase.co`) y la clave API **Secret key** (`sb_secret_...`) o, si el proyecto todavía ofrece claves antiguas, `service_role`.
6. Guardalas de forma privada. La clave secreta es exclusiva del backend; no es la clave publishable/anon. No debe incluirse en el frontend ni compartirse con nadie.

La aplicación crea automáticamente la carta inicial y las contraseñas cifradas mediante hash al acceder por primera vez. No hace falta importar manualmente los productos. Las tablas tienen Row Level Security y se retiran permisos de acceso directo para roles públicos.

### B. Subir el proyecto a GitHub

1. Creá un repositorio **privado** (por ejemplo `a-lo-tucu`) en https://github.com/new.
2. Subí el contenido de la carpeta ALoTucu, no la carpeta anidada. En la raíz del repositorio deben verse `api`, `public`, `server`, `netlify`, `netlify.toml`, `package.json` y `supabase.sql`. Se conserva vercel.json para quien use Vercel.
3. No subas archivos `.env`, el archivo de prueba `.local-data.json`, credenciales ni respaldos con datos personales.
4. Si preferís Git desde PowerShell, en la carpeta del proyecto:
   ```powershell
   git init
   git add .
   git commit -m "A Lo Tucu - pedidos online"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/a-lo-tucu.git
   git push -u origin main
   ```
   Reemplazá TU_USUARIO y el nombre por los reales.

### C. Configurar Netlify (opción gratuita para uso comercial)

1. Abrí https://app.netlify.com/ e iniciá sesión con GitHub. Usá el plan Free y no contrates extras.
2. En Projects, seleccioná Add new project → Import an existing project → GitHub. Autorizá solamente el repositorio del local y seleccionalo.
3. Elegí un nombre disponible, por ejemplo `alotucu-pedidos`. El archivo netlify.toml ya define la configuración: base raíz, rama main, build `npm run build`, publish `public`, functions `netlify/functions`. Node 22 está fijado en .node-version.
4. Agregá las cinco variables de entorno en la pantalla de importación o en Project configuration → Environment variables. Si hay que desplegar primero, guardalas y luego redeplegá. Seleccioná el contexto Production y ámbito Functions (o todos los ámbitos si el plan no permite distinguirlos). Mantené las claves fuera del repositorio.

| Variable | Valor |
|---|---|
| SUPABASE_URL | URL de tu proyecto Supabase |
| SUPABASE_SERVICE_ROLE_KEY | Secret key sb_secret_... de Supabase (o service_role antigua) |
| SESSION_SECRET | Texto aleatorio de al menos 32 caracteres |
| ADMIN_INITIAL_PASSWORD | Elegí una contraseña inicial segura y exclusiva |
| ADMIN_RECOVERY_PASSWORD | Elegí otra contraseña de respaldo, distinta y segura |

Para generar SESSION_SECRET en la terminal, ejecutá `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Guardá el resultado directamente en el panel de Netlify.

5. Publicá; abrí el dominio HTTPS de producción que te muestran (termina en .netlify.app). Después de verificar y cambiar las contraseñas iniciales, si el sitio está protegido por acceso de integrantes del equipo, usá Make public en el proyecto: la carta necesita estar accesible a todos. El panel del dueño permanece protegido por su propia contraseña.
6. Abrí la carta y luego agregá `?admin=1` al enlace para entrar al panel. Antes de compartir el enlace, cambiá las dos contraseñas iniciales.
7. Probá un pedido desde tu celular y verificalo en la computadora; completá envío y confirmá por WhatsApp. Comprobá que los cambios de precio y disponibilidad aparezcan en otro dispositivo.

Netlify Free permite uso comercial con 300 créditos mensuales para despliegues, ancho de banda, funciones y solicitudes; si se agotan, se suspende el sitio hasta el siguiente ciclo o hasta cambiar de plan. Supabase Free ofrece almacenamiento y uso limitados y puede pausar proyectos con poca actividad. Revisá tus límites; no hay garantía de disponibilidad permanente gratuita. No se necesitan dominios de pago. Vercel sigue disponible con la configuración vercel.json, pero Hobby no permite negocio comercial real.

## 3. Compartir el enlace

El cliente recibe el enlace público, por ejemplo `https://tu-proyecto.netlify.app/` (ejemplo, no es un enlace real del negocio). Puede abrirlo en cualquier navegador.

El dueño debe ingresar al mismo enlace añadiendo `?admin=1`. Una vez autenticado, el enlace público se muestra arriba del panel, con las acciones Copiar enlace y Compartir por WhatsApp.

### Instalar el panel en el celular del dueño

- Android/Chrome: abrir el panel por HTTPS, menú ⋮, Instalar aplicación/Agregar a pantalla de inicio.
- iPhone/Safari: Compartir > Agregar a pantalla de inicio.
- PC: opción Instalar del navegador, si está disponible.

La PWA usa el logo como ícono y arranca en el panel del local. También funciona sin instalar, desde el enlace. Necesita internet para obtener los productos y guardar pedidos.

## 4. Cómo se toma un pedido

1. El cliente explora categorías o busca un producto.
2. Selecciona la cantidad primero. Si elige varias unidades, puede elegir **Todas iguales** o **Una por una (diferentes)**. Para cada unidad personaliza presentación, ingredientes a quitar, ají, aderezos a quitar, agregados y observaciones; solo aparecen las opciones habilitadas para ese producto. Por ejemplo, dos sanguches pueden llevar preparaciones diferentes. Desde el carrito se edita cada preparación antes de confirmar.
3. Completa nombre, celular, retiro o cadete, dirección y barrio si corresponde, forma de pago y referencias.
4. Presiona Continuar a WhatsApp. Se guarda la solicitud, se muestra el botón de envío y se abre un mensaje con el detalle. **El cliente debe presionar Enviar en WhatsApp**. Si no lo envía, el registro igualmente puede quedar en el panel como solicitud; el dueño debe comprobar el chat antes de preparar.
5. El dueño verá el pedido en el panel (actualización automática cada 20 s cuando no esté editando un campo). También puede pulsar Actualizar.
6. Si va un cadete, escribe el costo en el pedido y toca Guardar costo de envío; el total se calcula automáticamente. Retiro tiene costo cero.
7. Toca Enviar total y pedir comprobante (transferencia), o Enviar total (efectivo). Se abre el chat del cliente con el mensaje prearmado.
8. El cliente debe enviar el comprobante **por WhatsApp tras recibir el total**. El dueño verifica la transferencia real en su banco, pulsa Verifiqué el pago y confirma. Luego puede abrir el mensaje Avisar pago recibido.
9. Toca Avisar listo para retirar o Avisar que va el cadete, según el tipo de entrega.
10. Cuando termine, puede quitar el pedido del panel. Eso elimina el registro en la app, no el chat de WhatsApp.

**WhatsApp común no permite enviar mensajes silenciosamente, verificar depósitos ni adjuntar un archivo a un enlace wa.me.** Todos los mensajes se abren como borradores y la persona pulsa Enviar. No se almacena el comprobante bancario en la base.

## 5. Editar la carta

En Productos:
- Editar el producto o crear uno nuevo.
- Escribir una categoría existente o nueva.
- Configurar presentaciones y precios (por ejemplo entera y media).
- Ingredientes separados por comas: cada ingrediente se convierte en una opción para quitar. Los aderezos que trae el producto se editan en su propio campo y solo aparecen como opciones para quitar; no se agregan aderezos que no están en el menú.
- Habilitar ají y elección de aderezos.
- Elegir los agregados que se ofrecen.
- Guardar, agotar, reactivar o eliminar.

En Agregados: crear y actualizar extras con precios, disponibilidad y eliminación. Para ofrecerlos en un producto, marcarlos al editar ese producto.

En Disponibilidad: pausar el local o alternar ingredientes. Por ejemplo, marcar Molida agotada pausa toda la carta que contenga Molida. Reactivarla vuelve a habilitar los productos que no estén agotados individualmente. Los clientes ven “Agotado” y no pueden agregar estos ítems; el servidor también rechaza pedidos desactualizados o manipulados.

En Configuración: editar dirección, horario, contraseña principal y contraseña de respaldo.

Los cambios se guardan en Supabase y llegan a los dispositivos al volver al menú/actualizar. El horario es informativo; el botón Pausar pedidos controla si se aceptan.

## 6. Datos iniciales y revisión antes de abrir al público

- WhatsApp del comercio: +54 9 3815 30-8444.
- Dirección: Diagonal Luis Agote 495.
- Horario: 21:00 a 00:30.
- 36 productos de las 3 cartas suministradas; las presentaciones se guardan como variantes.
- Los dos precios de pizzas se interpretaron como entera/media pizza. Confirmar con el dueño; no se implementó pizza mitad y mitad porque no se confirmó esa modalidad.
- “Americana doble” conserva precio e ingredientes, pero no se afirma la cantidad exacta de medallones porque la carta parecía tener un error ("12 medallones"). Confirmar.
- Se respetó “verduras” literalmente, sin inventar qué verduras contienen los productos. En los que dicen “aderezo/aderezos” se habilitó quitar todos, mayonesa o Savora, según lo indicado por Juli; el dueño puede corregirlos si son otros. En los que especifican mayonesa/barbacoa solo aparecen esos aderezos. No se agregaron ketchup, mostaza genérica ni ingredientes inferidos.
- Milanesa napo y matambre a la pizza no tienen lista de ingredientes en las imágenes, por eso no poseen casillas inventadas: cada unidad tiene un campo para indicaciones sobre cómo prepararla o qué quitar.
- Los tres agregados de la carta se ofrecen en Hamburguesas (Cheddar $1.000, Bacon $1.000 y Medallón de carne $2.000). El dueño puede asignarlos a otros productos si decide ofrecerlos.
- El diseño usa Barlow Condensed y DM Sans, con fuentes locales y colores cálidos. El logo HD aparece en mayor tamaño. Las licencias de las fuentes están en public/assets/fonts.
- La imagen del logo es una recreación nítida del original. Está en public/assets/logo-hd.png.

Probá un pedido de retiro en efectivo y un pedido de cadete con transferencia con teléfonos de prueba antes de difundir el enlace.

## 7. Código y pruebas

Frontend: HTML, CSS y JavaScript nativo, sin dependencias para rapidez y mantenimiento. Backend Node.js (función Netlify o Vercel), Supabase (PostgreSQL), PWA. Los archivos públicos no contienen las claves de la base ni permiten edición sin autenticación en el backend. La sesión usa cookie HttpOnly y firma, contraseñas con scrypt y salt, limitación básica de intentos de login; al cambiar la clave se invalidan sesiones antiguas. No es una auditoría formal de seguridad.

Ejecutá `npm test` (prueba aislada de API: no modifica tu base publicada ni tus datos de prueba) y `npm run build`. Se probaron el catálogo completo y sus precios, el flujo de envío y total, retiro, dos unidades con distintas personalizaciones, el mensaje de WhatsApp agrupado, cambios de precio, disponibilidad, acceso protegido, contraseña, recuperación y restauración de carta con datos locales. Netlify/Supabase reales requieren que hagas la configuración y la prueba final. La validación visual en navegador no pudo completarse en este entorno; revisá el diseño en CHROME de tu PC y celular en modo prueba antes de publicar.

**No compartas contraseñas ni datos de pedidos.** Evitá exponer la base por fuera de la aplicación y borrá los pedidos ya atendidos cuando no sean necesarios.
