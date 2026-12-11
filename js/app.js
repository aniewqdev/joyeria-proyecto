const CLAVES_STORAGE = {
    clientes: "darling_clientes",
    clienteActivo: "darling_cliente_activo",
    carritos: "darling_carritos",
    pedidos: "darling_pedidos",
    cambiosAdmin: "darling_admin_cambios"
};

const estado = {
    productosBase: [],
    productos: [],
    clientes: [],
    clienteActivoId: null,
    carritos: {},
    pedidos: {},
    cambiosAdmin: {
        agregados: [],
        editados: {},
        eliminadosIds: []
    },
    vistaActual: "inicio",
    productoDetalleId: null,
    filtros: {
        coleccion: "todas",
        soloOferta: false,
        soloStock: false
    }
};

function formatearColones(monto) {
    return `₡${Number(monto || 0).toLocaleString("es-CR")}`;
}

function leerStorage(clave, valorPorDefecto) {
    try {
        const raw = localStorage.getItem(clave);
        return raw ? JSON.parse(raw) : valorPorDefecto;
    } catch (error) {
        return valorPorDefecto;
    }
}

function guardarStorage(clave, valor) {
    localStorage.setItem(clave, JSON.stringify(valor));
}

function mostrarEstadoGlobal(mensaje, esError = false) {
    const caja = document.getElementById("estado-global");
    if (!caja) return;

    if (!mensaje) {
        caja.textContent = "";
        caja.classList.add("oculto");
        return;
    }

    caja.textContent = mensaje;
    caja.classList.remove("oculto");
    caja.style.borderColor = esError ? "var(--color-oferta)" : "var(--color-acento)";
}

function tieneOfertaValida(producto) {
    return (
        typeof producto.precioOferta === "number" &&
        producto.precioOferta > 0 &&
        producto.precioOferta < producto.precio
    );
}

function obtenerPrecioUnitario(producto) {
    return tieneOfertaValida(producto) ? producto.precioOferta : producto.precio;
}

function combinarProductos() {
    const { agregados, editados, eliminadosIds } = estado.cambiosAdmin;

    const baseCombinada = estado.productosBase
        .filter((prod) => !eliminadosIds.includes(prod.id))
        .map((prod) => {
            const edicion = editados[prod.id];
            return edicion ? { ...prod, ...edicion, esBase: true } : { ...prod, esBase: true };
        });

    const agregadosValidos = agregados
        .filter((prod) => !eliminadosIds.includes(prod.id))
        .map((prod) => ({ ...prod, esBase: false }));

    estado.productos = [...baseCombinada, ...agregadosValidos];
}

async function cargarCatalogoBase() {
    mostrarEstadoGlobal("Cargando catálogo de Joyería Darling...");

    try {
        const respuesta = await fetch("./data/productos.json");
        if (!respuesta.ok) {
            throw new Error(`Error HTTP ${respuesta.status}`);
        }

        const datos = await respuesta.json();
        if (!Array.isArray(datos)) {
            throw new Error("El formato de productos.json no es válido.");
        }

        estado.productosBase = datos;
        combinarProductos();
        mostrarEstadoGlobal("");
        return true;
    } catch (error) {
        mostrarEstadoGlobal(
            `No se pudo cargar el catálogo inicial (${error.message}). Abre el proyecto con un servidor local (ej. Live Server) y revisa data/productos.json.`,
            true
        );
        return false;
    }
}

function obtenerClienteActivo() {
    return estado.clientes.find((c) => c.id === estado.clienteActivoId) || null;
}

function validarNombreCliente(nombreRaw, ignorarId = null) {
    const nombre = nombreRaw.trim();
    if (!nombre) {
        return "El nombre del cliente es obligatorio.";
    }
    if (nombre.length < 3 || nombre.length > 30) {
        return "El nombre debe tener entre 3 y 30 caracteres.";
    }
    const duplicado = estado.clientes.some(
        (c) => c.id !== ignorarId && c.nombre.toLowerCase() === nombre.toLowerCase()
    );
    if (duplicado) {
        return "Ya existe otro cliente con ese nombre.";
    }
    return "";
}

function renderizarSelectorClientes() {
    const select = document.getElementById("selector-cliente");
    if (!select) return;

    select.innerHTML = `<option value="">Sin cliente activo</option>`;
    estado.clientes.forEach((cliente) => {
        const opt = document.createElement("option");
        opt.value = cliente.id;
        opt.textContent = cliente.nombre;
        select.appendChild(opt);
    });

    if (estado.clienteActivoId && obtenerClienteActivo()) {
        select.value = estado.clienteActivoId;
    } else {
        estado.clienteActivoId = null;
        select.value = "";
    }

    actualizarContadorCarrito();
}

function configurarEventosClientes() {
    const btnGestionar = document.getElementById("btn-gestionar-clientes");
    const panel = document.getElementById("panel-clientes");
    const selectCliente = document.getElementById("selector-cliente");
    const formCliente = document.getElementById("form-cliente");
    const inputNombre = document.getElementById("input-nombre-cliente");
    const errorNombre = document.getElementById("error-nombre-cliente");
    const btnRenombrar = document.getElementById("btn-renombrar-cliente");
    const btnEliminar = document.getElementById("btn-eliminar-cliente");

    if (btnGestionar && panel) {
        btnGestionar.addEventListener("click", () => {
            panel.classList.toggle("oculto");
            if (errorNombre) errorNombre.textContent = "";
        });
    }

    if (selectCliente) {
        selectCliente.addEventListener("change", () => {
            estado.clienteActivoId = selectCliente.value || null;
            guardarStorage(CLAVES_STORAGE.clienteActivo, estado.clienteActivoId);
            actualizarContadorCarrito();
            if (estado.vistaActual === "carrito") {
                renderizarCarrito();
            }
        });
    }

    if (formCliente) {
        formCliente.addEventListener("submit", (e) => {
            e.preventDefault();
            const error = validarNombreCliente(inputNombre.value);
            errorNombre.textContent = error;
            if (error) return;

            const nuevoCliente = {
                id: `cli-${Date.now()}`,
                nombre: inputNombre.value.trim()
            };

            estado.clientes.push(nuevoCliente);
            estado.clienteActivoId = nuevoCliente.id;
            estado.carritos[nuevoCliente.id] = [];
            estado.pedidos[nuevoCliente.id] = [];

            guardarStorage(CLAVES_STORAGE.clientes, estado.clientes);
            guardarStorage(CLAVES_STORAGE.clienteActivo, estado.clienteActivoId);
            guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
            guardarStorage(CLAVES_STORAGE.pedidos, estado.pedidos);

            inputNombre.value = "";
            renderizarSelectorClientes();
            mostrarEstadoGlobal(`Cliente "${nuevoCliente.nombre}" creado y seleccionado.`);
            if (estado.vistaActual === "carrito") renderizarCarrito();
        });
    }

    if (btnRenombrar) {
        btnRenombrar.addEventListener("click", () => {
            const activo = obtenerClienteActivo();
            if (!activo) {
                errorNombre.textContent = "Selecciona primero un cliente activo para renombrar.";
                return;
            }

            const error = validarNombreCliente(inputNombre.value, activo.id);
            errorNombre.textContent = error;
            if (error) return;

            activo.nombre = inputNombre.value.trim();
            guardarStorage(CLAVES_STORAGE.clientes, estado.clientes);
            inputNombre.value = "";
            renderizarSelectorClientes();
            mostrarEstadoGlobal(`Cliente renombrado a "${activo.nombre}".`);
        });
    }

    if (btnEliminar) {
        btnEliminar.addEventListener("click", () => {
            const activo = obtenerClienteActivo();
            if (!activo) {
                errorNombre.textContent = "Selecciona primero un cliente activo para eliminar.";
                return;
            }

            const idEliminar = activo.id;
            estado.clientes = estado.clientes.filter((c) => c.id !== idEliminar);
            delete estado.carritos[idEliminar];
            delete estado.pedidos[idEliminar];
            estado.clienteActivoId = estado.clientes.length > 0 ? estado.clientes[0].id : null;

            guardarStorage(CLAVES_STORAGE.clientes, estado.clientes);
            guardarStorage(CLAVES_STORAGE.clienteActivo, estado.clienteActivoId);
            guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
            guardarStorage(CLAVES_STORAGE.pedidos, estado.pedidos);

            errorNombre.textContent = "";
            renderizarSelectorClientes();
            mostrarEstadoGlobal(`Cliente "${activo.nombre}" eliminado.`);
            if (estado.vistaActual === "carrito") renderizarCarrito();
        });
    }
}

function mostrarVista(nombreVista) {
    estado.vistaActual = nombreVista;

    document.querySelectorAll(".vista").forEach((sec) => {
        sec.classList.toggle("oculto", sec.id !== `vista-${nombreVista}`);
    });

    document.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.classList.toggle("activo", btn.dataset.vista === nombreVista);
    });

    if (nombreVista === "inicio") renderizarInicio();
    if (nombreVista === "catalogo") renderizarCatalogo();
    if (nombreVista === "detalle") renderizarDetalle();
    if (nombreVista === "carrito") renderizarCarrito();
    if (nombreVista === "admin") renderizarAdmin();
}

function configurarNavegacion() {
    document.querySelectorAll("[data-vista]").forEach((elemento) => {
        elemento.addEventListener("click", (e) => {
            if (elemento.tagName === "A") e.preventDefault();
            const destino = elemento.dataset.vista;
            if (destino) mostrarVista(destino);
        });
    });
}

function crearTarjetaProducto(producto) {
    const article = document.createElement("article");
    article.className = "card";

    const enOferta = tieneOfertaValida(producto);
    const agotado = Number(producto.stock) <= 0;

    const precioHtml = enOferta
        ? `<span class="precio-tachado">${formatearColones(producto.precio)}</span>
       <span class="precio-oferta">${formatearColones(producto.precioOferta)}</span>`
        : `<span>${formatearColones(producto.precio)}</span>`;

    const estadoStockHtml = agotado
        ? `<span class="badge-agotado">Agotado</span>`
        : `<span>Disponibles: ${producto.stock}</span>`;

    article.innerHTML = `
    <img src="${producto.imagen}" alt="${producto.nombre}" />
    <div>
      <p class="eyebrow">${producto.coleccion}</p>
      <h3>${producto.nombre}</h3>
      <p>${precioHtml}</p>
      <p>${estadoStockHtml}</p>
    </div>
    <button type="button" class="btn-secondary btn-ver-detalle">Ver detalle</button>
  `;

    article.querySelector(".btn-ver-detalle").addEventListener("click", () => {
        estado.productoDetalleId = producto.id;
        mostrarVista("detalle");
    });

    return article;
}

function renderizarInicio() {
    const gridDestacados = document.getElementById("grid-destacados");
    const listaColecciones = document.getElementById("lista-colecciones");
    if (!gridDestacados || !listaColecciones) return;

    gridDestacados.innerHTML = "";
    estado.productos.slice(0, 3).forEach((prod) => {
        gridDestacados.appendChild(crearTarjetaProducto(prod));
    });

    listaColecciones.innerHTML = "";
    const coleccionesUnicas = [
        ...new Set(estado.productos.map((p) => p.coleccion).filter(Boolean))
    ];

    coleccionesUnicas.forEach((col) => {
        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `
      <div>
        <p class="eyebrow">Colección</p>
        <h3>${col}</h3>
        <p>Piezas seleccionadas de la línea ${col}.</p>
      </div>
      <button type="button" class="btn-primary btn-ir-coleccion">Ver colección</button>
    `;

        card.querySelector(".btn-ir-coleccion").addEventListener("click", () => {
            estado.filtros.coleccion = col;
            mostrarVista("catalogo");
        });

        listaColecciones.appendChild(card);
    });
}

function poblarFiltroColecciones() {
    const select = document.getElementById("filtro-coleccion");
    if (!select) return;

    const colecciones = [
        ...new Set(estado.productos.map((p) => p.coleccion).filter(Boolean))
    ];

    select.innerHTML = `<option value="todas">Todas</option>`;
    colecciones.forEach((col) => {
        const opt = document.createElement("option");
        opt.value = col;
        opt.textContent = col;
        select.appendChild(opt);
    });

    if (
        estado.filtros.coleccion !== "todas" &&
        !colecciones.includes(estado.filtros.coleccion)
    ) {
        estado.filtros.coleccion = "todas";
    }
    select.value = estado.filtros.coleccion;
}

function obtenerProductosFiltrados() {
    const { coleccion, soloOferta, soloStock } = estado.filtros;

    return estado.productos.filter((prod) => {
        if (coleccion !== "todas" && prod.coleccion !== coleccion) return false;
        if (soloOferta && !tieneOfertaValida(prod)) return false;
        if (soloStock && Number(prod.stock) <= 0) return false;
        return true;
    });
}

function renderizarCatalogo() {
    poblarFiltroColecciones();

    const checkOferta = document.getElementById("filtro-oferta");
    const checkStock = document.getElementById("filtro-stock");
    if (checkOferta) checkOferta.checked = estado.filtros.soloOferta;
    if (checkStock) checkStock.checked = estado.filtros.soloStock;

    const grid = document.getElementById("grid-catalogo");
    if (!grid) return;

    grid.innerHTML = "";
    const filtrados = obtenerProductosFiltrados();

    if (filtrados.length === 0) {
        grid.innerHTML = `<p>No hay joyas que coincidan con los filtros seleccionados.</p>`;
        return;
    }

    filtrados.forEach((prod) => grid.appendChild(crearTarjetaProducto(prod)));
}

function configurarEventosCatalogo() {
    const selectColeccion = document.getElementById("filtro-coleccion");
    const checkOferta = document.getElementById("filtro-oferta");
    const checkStock = document.getElementById("filtro-stock");
    const btnLimpiar = document.getElementById("btn-limpiar-filtros");

    if (selectColeccion) {
        selectColeccion.addEventListener("change", () => {
            estado.filtros.coleccion = selectColeccion.value;
            renderizarCatalogo();
        });
    }

    if (checkOferta) {
        checkOferta.addEventListener("change", () => {
            estado.filtros.soloOferta = checkOferta.checked;
            renderizarCatalogo();
        });
    }

    if (checkStock) {
        checkStock.addEventListener("change", () => {
            estado.filtros.soloStock = checkStock.checked;
            renderizarCatalogo();
        });
    }

    if (btnLimpiar) {
        btnLimpiar.addEventListener("click", () => {
            estado.filtros = { coleccion: "todas", soloOferta: false, soloStock: false };
            renderizarCatalogo();
        });
    }
}

function renderizarDetalle() {
    const contenedor = document.getElementById("detalle-producto");
    const gridRelacionados = document.getElementById("grid-relacionados");
    if (!contenedor || !gridRelacionados) return;

    const producto = estado.productos.find((p) => p.id === estado.productoDetalleId);
    if (!producto) {
        contenedor.innerHTML = `<p>Selecciona un producto del catálogo para ver su detalle.</p>`;
        gridRelacionados.innerHTML = "";
        return;
    }

    const enOferta = tieneOfertaValida(producto);
    const agotado = Number(producto.stock) <= 0;

    const precioHtml = enOferta
        ? `<span class="precio-tachado">${formatearColones(producto.precio)}</span>
       <span class="precio-oferta">${formatearColones(producto.precioOferta)}</span>`
        : `<span>${formatearColones(producto.precio)}</span>`;

    contenedor.innerHTML = `
    <div>
      <img src="${producto.imagen}" alt="${producto.nombre}" />
    </div>
    <div>
      <p class="eyebrow">Colección ${producto.coleccion}</p>
      <h2>${producto.nombre}</h2>
      <p>${precioHtml}</p>
      <p>${producto.descripcion}</p>
      <p>${agotado
            ? '<span class="badge-agotado">Agotado</span>'
            : `Unidades disponibles: <strong>${producto.stock}</strong>`
        }</p>

      <div class="campo" style="max-width: 160px; margin: 1rem 0;">
        <label for="cantidad-detalle">Cantidad</label>
        <input
          type="number"
          id="cantidad-detalle"
          min="1"
          max="${Math.max(1, Number(producto.stock))}"
          value="1"
          ${agotado ? "disabled" : ""}
        />
      </div>

      <button
        type="button"
        id="btn-agregar-carrito"
        class="btn-primary"
        ${agotado ? "disabled" : ""}
      >
        ${agotado ? "Producto agotado" : "Agregar al carrito"}
      </button>
    </div>
  `;

    const btnAgregar = document.getElementById("btn-agregar-carrito");
    const inputCantidad = document.getElementById("cantidad-detalle");

    if (btnAgregar && !agotado) {
        btnAgregar.addEventListener("click", () => {
            agregarAlCarrito(producto.id, Number(inputCantidad ? inputCantidad.value : 1));
        });
    }

    gridRelacionados.innerHTML = "";
    estado.productos
        .filter((p) => p.coleccion === producto.coleccion && p.id !== producto.id)
        .slice(0, 3)
        .forEach((rel) => gridRelacionados.appendChild(crearTarjetaProducto(rel)));
}

function obtenerCarritoActivo() {
    if (!estado.clienteActivoId) return [];
    if (!Array.isArray(estado.carritos[estado.clienteActivoId])) {
        estado.carritos[estado.clienteActivoId] = [];
    }
    return estado.carritos[estado.clienteActivoId];
}

function actualizarContadorCarrito() {
    const contador = document.getElementById("contador-carrito");
    if (!contador) return;

    if (!estado.clienteActivoId) {
        contador.textContent = "0";
        return;
    }

    const total = obtenerCarritoActivo().reduce(
        (acc, item) => acc + Number(item.cantidad || 0),
        0
    );
    contador.textContent = String(total);
}

function agregarAlCarrito(productoId, cantidadSolicitada) {
    if (!estado.clienteActivoId) {
        mostrarEstadoGlobal(
            "Selecciona o crea un cliente en el encabezado antes de agregar productos.",
            true
        );
        return;
    }

    const producto = estado.productos.find((p) => p.id === productoId);
    if (!producto) return;

    const stockDisponible = Number(producto.stock || 0);
    if (stockDisponible <= 0) {
        mostrarEstadoGlobal("Este producto está agotado.", true);
        return;
    }

    if (!Number.isInteger(cantidadSolicitada) || cantidadSolicitada < 1) {
        mostrarEstadoGlobal("Ingresa una cantidad entera válida (mínimo 1).", true);
        return;
    }

    const carrito = obtenerCarritoActivo();
    const existente = carrito.find((item) => item.productoId === productoId);
    const actual = existente ? Number(existente.cantidad) : 0;

    if (actual + cantidadSolicitada > stockDisponible) {
        mostrarEstadoGlobal(
            `No puedes superar el stock disponible (${stockDisponible} unidades) de "${producto.nombre}".`,
            true
        );
        return;
    }

    if (existente) {
        existente.cantidad = actual + cantidadSolicitada;
    } else {
        carrito.push({ productoId, cantidad: cantidadSolicitada });
    }

    estado.carritos[estado.clienteActivoId] = carrito;
    guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
    actualizarContadorCarrito();
    mostrarEstadoGlobal(`Se agregó "${producto.nombre}" al carrito.`);
}

function sincronizarCarritoConStock() {
    const carrito = obtenerCarritoActivo();
    const avisos = [];
    const carritoAjustado = [];

    carrito.forEach((item) => {
        const producto = estado.productos.find((p) => p.id === item.productoId);
        if (!producto || Number(producto.stock) <= 0) {
            avisos.push(
                `Se retiró "${producto ? producto.nombre : "un producto"}" porque ya no tiene stock disponible.`
            );
            return;
        }

        if (item.cantidad > Number(producto.stock)) {
            avisos.push(
                `La cantidad de "${producto.nombre}" se ajustó de ${item.cantidad} a ${producto.stock} por disponibilidad.`
            );
            carritoAjustado.push({ productoId: item.productoId, cantidad: Number(producto.stock) });
        } else {
            carritoAjustado.push(item);
        }
    });

    if (avisos.length > 0) {
        estado.carritos[estado.clienteActivoId] = carritoAjustado;
        guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
        actualizarContadorCarrito();
    }

    return avisos;
}

function renderizarHistorialPedidos() {
    const contenedor = document.getElementById("historial-pedidos");
    if (!contenedor) return;

    if (!estado.clienteActivoId) {
        contenedor.innerHTML = `<p>Selecciona un cliente activo para ver su historial.</p>`;
        return;
    }

    const listaPedidos = estado.pedidos[estado.clienteActivoId] || [];
    if (listaPedidos.length === 0) {
        contenedor.innerHTML = `<p>Este cliente aún no tiene pedidos registrados.</p>`;
        return;
    }

    contenedor.innerHTML = "";
    listaPedidos
        .slice()
        .reverse()
        .forEach((pedido) => {
            const card = document.createElement("article");
            card.className = "card";
            card.style.marginBottom = "1rem";

            const itemsHtml = pedido.items
                .map((i) => `<li>${i.nombre} × ${i.cantidad} (${formatearColones(i.subtotal)})</li>`)
                .join("");

            card.innerHTML = `
        <div>
          <p class="eyebrow">Pedido #${pedido.numero}</p>
          <p><strong>Fecha:</strong> ${pedido.fecha}</p>
          <ul>${itemsHtml}</ul>
          <p><strong>Total pagado:</strong> ${formatearColones(pedido.total)}</p>
        </div>
      `;
            contenedor.appendChild(card);
        });
}

function renderizarCarrito() {
    const avisoBox = document.getElementById("aviso-carrito");
    const contenido = document.getElementById("contenido-carrito");
    const lista = document.getElementById("lista-carrito");
    const elSubtotal = document.getElementById("resumen-subtotal");
    const elAhorro = document.getElementById("resumen-ahorro");
    const elTotal = document.getElementById("resumen-total");

    if (!avisoBox || !contenido || !lista) return;

    if (!estado.clienteActivoId || !obtenerClienteActivo()) {
        avisoBox.textContent =
            "Debes seleccionar o crear un cliente activo en el header para usar el carrito.";
        avisoBox.classList.remove("oculto");
        contenido.classList.add("oculto");
        renderizarHistorialPedidos();
        return;
    }

    const avisosStock = sincronizarCarritoConStock();
    const carrito = obtenerCarritoActivo();

    if (avisosStock.length > 0) {
        avisoBox.textContent = avisosStock.join(" ");
        avisoBox.classList.remove("oculto");
    } else {
        avisoBox.classList.add("oculto");
    }

    if (carrito.length === 0) {
        if (avisosStock.length === 0) {
            avisoBox.textContent = "Tu carrito está vacío. Agrega joyas desde el catálogo.";
            avisoBox.classList.remove("oculto");
        }
        contenido.classList.add("oculto");
        renderizarHistorialPedidos();
        return;
    }

    contenido.classList.remove("oculto");
    lista.innerHTML = "";

    let subtotalRegular = 0;
    let ahorroTotal = 0;
    let totalFinal = 0;

    carrito.forEach((item) => {
        const producto = estado.productos.find((p) => p.id === item.productoId);
        if (!producto) return;

        const unitario = obtenerPrecioUnitario(producto);
        const lineaRegular = producto.precio * item.cantidad;
        const lineaTotal = unitario * item.cantidad;
        const lineaAhorro = tieneOfertaValida(producto)
            ? (producto.precio - producto.precioOferta) * item.cantidad
            : 0;

        subtotalRegular += lineaRegular;
        ahorroTotal += lineaAhorro;
        totalFinal += lineaTotal;

        const fila = document.createElement("article");
        fila.className = "card";
        fila.style.marginBottom = "1rem";
        fila.innerHTML = `
      <div>
        <h3>${producto.nombre}</h3>
        <p>Precio unitario: ${formatearColones(unitario)} | Disponible: ${producto.stock}</p>
        <p>Subtotal línea: <strong>${formatearColones(lineaTotal)}</strong></p>
      </div>
      <div class="client-actions">
        <button type="button" class="btn-secondary btn-bajar">-</button>
        <span><strong>${item.cantidad}</strong></span>
        <button type="button" class="btn-secondary btn-subir">+</button>
        <button type="button" class="btn-danger btn-quitar">Eliminar</button>
      </div>
    `;

        fila.querySelector(".btn-bajar").addEventListener("click", () => {
            if (item.cantidad > 1) {
                item.cantidad -= 1;
            } else {
                const idx = carrito.indexOf(item);
                if (idx > -1) carrito.splice(idx, 1);
            }
            guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
            actualizarContadorCarrito();
            renderizarCarrito();
        });

        fila.querySelector(".btn-subir").addEventListener("click", () => {
            if (item.cantidad + 1 > Number(producto.stock)) {
                mostrarEstadoGlobal(
                    `Stock máximo alcanzado (${producto.stock} unidades) para "${producto.nombre}".`,
                    true
                );
                return;
            }
            item.cantidad += 1;
            guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
            actualizarContadorCarrito();
            renderizarCarrito();
        });

        fila.querySelector(".btn-quitar").addEventListener("click", () => {
            const idx = carrito.indexOf(item);
            if (idx > -1) carrito.splice(idx, 1);
            guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
            actualizarContadorCarrito();
            renderizarCarrito();
        });

        lista.appendChild(fila);
    });

    if (elSubtotal) elSubtotal.textContent = formatearColones(subtotalRegular);
    if (elAhorro) elAhorro.textContent = formatearColones(ahorroTotal);
    if (elTotal) elTotal.textContent = formatearColones(totalFinal);

    renderizarHistorialPedidos();
}

function configurarEventoPago() {
    const btnPagar = document.getElementById("btn-pagar");
    const confirmacionBox = document.getElementById("confirmacion-pedido");
    if (!btnPagar) return;

    btnPagar.addEventListener("click", () => {
        procesarPagoCarrito(confirmacionBox);
    });
}

function procesarPagoCarrito(confirmacionBox) {
    if (!estado.clienteActivoId) return;
    const carrito = obtenerCarritoActivo();
    if (carrito.length === 0) return;

    const itemsPedido = [];
    let totalPedido = 0;

    carrito.forEach((item) => {
        const producto = estado.productos.find((p) => p.id === item.productoId);
        if (!producto) return;

        const unitario = obtenerPrecioUnitario(producto);
        const subtotal = unitario * item.cantidad;
        totalPedido += subtotal;

        itemsPedido.push({
            productoId: producto.id,
            nombre: producto.nombre,
            cantidad: item.cantidad,
            precioUnitario: unitario,
            subtotal
        });

        const nuevoStock = Math.max(0, Number(producto.stock) - item.cantidad);
        actualizarCamposProducto(producto.id, {
            precio: producto.precio,
            precioOferta: producto.precioOferta,
            stock: nuevoStock
        });
    });

    const numeroPedido = `DRL-${Date.now().toString().slice(-6)}`;
    const nuevoPedido = {
        numero: numeroPedido,
        fecha: new Date().toLocaleString("es-CR"),
        items: itemsPedido,
        total: totalPedido
    };

    if (!Array.isArray(estado.pedidos[estado.clienteActivoId])) {
        estado.pedidos[estado.clienteActivoId] = [];
    }
    estado.pedidos[estado.clienteActivoId].push(nuevoPedido);
    estado.carritos[estado.clienteActivoId] = [];

    guardarStorage(CLAVES_STORAGE.pedidos, estado.pedidos);
    guardarStorage(CLAVES_STORAGE.carritos, estado.carritos);
    actualizarContadorCarrito();

    mostrarEstadoGlobal(
        `¡Compra confirmada! Pedido #${numeroPedido} por ${formatearColones(totalPedido)}.`
    );
    if (confirmacionBox) {
        confirmacionBox.textContent = `Pedido confirmado: #${numeroPedido}`;
        confirmacionBox.classList.remove("oculto");
    }

    renderizarCarrito();
}

function actualizarCamposProducto(id, { precio, precioOferta, stock }) {
    const esAgregado = estado.cambiosAdmin.agregados.find((p) => p.id === id);
    if (esAgregado) {
        esAgregado.precio = precio;
        esAgregado.precioOferta = precioOferta;
        esAgregado.stock = stock;
    } else {
        estado.cambiosAdmin.editados[id] = {
            precio,
            precioOferta,
            stock
        };
    }

    guardarStorage(CLAVES_STORAGE.cambiosAdmin, estado.cambiosAdmin);
    combinarProductos();
}

function limpiarErroresAdmin() {
    [
        "error-prod-nombre",
        "error-prod-precio",
        "error-prod-oferta",
        "error-prod-stock",
        "error-prod-coleccion",
        "error-prod-imagen",
        "error-prod-descripcion"
    ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = "";
    });
}

function configurarFormularioAdmin() {
    const form = document.getElementById("form-producto");
    if (!form) return;

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        limpiarErroresAdmin();

        const nombre = document.getElementById("prod-nombre").value.trim();
        const precioRaw = document.getElementById("prod-precio").value.trim();
        const ofertaRaw = document.getElementById("prod-oferta").value.trim();
        const stockRaw = document.getElementById("prod-stock").value.trim();
        const coleccion = document.getElementById("prod-coleccion").value.trim();
        const imagen = document.getElementById("prod-imagen").value.trim();
        const descripcion = document.getElementById("prod-descripcion").value.trim();

        let valido = true;

        if (!nombre) {
            document.getElementById("error-prod-nombre").textContent = "El nombre es obligatorio.";
            valido = false;
        }

        const precio = Number(precioRaw);
        if (!precioRaw || Number.isNaN(precio) || precio <= 0) {
            document.getElementById("error-prod-precio").textContent =
                "El precio debe ser mayor que 0.";
            valido = false;
        }

        let precioOferta = null;
        if (ofertaRaw !== "") {
            precioOferta = Number(ofertaRaw);
            if (Number.isNaN(precioOferta) || precioOferta <= 0 || precioOferta >= precio) {
                document.getElementById("error-prod-oferta").textContent =
                    "La oferta debe ser mayor que 0 y menor que el precio.";
                valido = false;
            }
        }

        const stock = Number(stockRaw);
        if (stockRaw === "" || !Number.isInteger(stock) || stock < 0) {
            document.getElementById("error-prod-stock").textContent =
                "El stock debe ser un número entero mayor o igual a 0.";
            valido = false;
        }

        if (!coleccion) {
            document.getElementById("error-prod-coleccion").textContent =
                "Selecciona una colección.";
            valido = false;
        }

        if (!imagen) {
            document.getElementById("error-prod-imagen").textContent =
                "La ruta de imagen es obligatoria.";
            valido = false;
        }

        if (!valido) return;

        const nuevoProducto = {
            id: Date.now(),
            nombre,
            precio,
            precioOferta,
            stock,
            coleccion,
            imagen,
            descripcion: descripcion || `Joya exclusiva de la colección ${coleccion}.`
        };

        estado.cambiosAdmin.agregados.push(nuevoProducto);
        guardarStorage(CLAVES_STORAGE.cambiosAdmin, estado.cambiosAdmin);
        combinarProductos();

        form.reset();
        mostrarEstadoGlobal(`Producto "${nuevoProducto.nombre}" agregado al catálogo.`);
        renderizarAdmin();
    });
}

function renderizarAdmin() {
    const tbody = document.getElementById("tabla-admin-body");
    if (!tbody) return;

    tbody.innerHTML = "";

    estado.productos.forEach((prod) => {
        const tr = document.createElement("tr");

        tr.innerHTML = `
      <td>${prod.nombre} ${prod.esBase ? "<small>(Base)</small>" : "<small>(Nuevo)</small>"}</td>
      <td>${prod.coleccion}</td>
      <td><input type="number" class="edit-precio" min="1" step="1" value="${prod.precio}" style="width: 100px;" /></td>
      <td><input type="number" class="edit-oferta" min="1" step="1" value="${prod.precioOferta ?? ""}" placeholder="Sin oferta" style="width: 100px;" /></td>
      <td><input type="number" class="edit-stock" min="0" step="1" value="${prod.stock}" style="width: 75px;" /></td>
      <td>
        <button type="button" class="btn-primary btn-guardar-edicion">Guardar</button>
        ${prod.esBase
                ? ""
                : '<button type="button" class="btn-danger btn-eliminar-prod">Eliminar</button>'
            }
      </td>
    `;

        tr.querySelector(".btn-guardar-edicion").addEventListener("click", () => {
            const nuevoPrecio = Number(tr.querySelector(".edit-precio").value);
            const ofertaStr = tr.querySelector(".edit-oferta").value.trim();
            const nuevaOferta = ofertaStr === "" ? null : Number(ofertaStr);
            const nuevoStock = Number(tr.querySelector(".edit-stock").value);

            if (Number.isNaN(nuevoPrecio) || nuevoPrecio <= 0) {
                mostrarEstadoGlobal("El precio editado debe ser mayor que 0.", true);
                return;
            }
            if (
                nuevaOferta !== null &&
                (Number.isNaN(nuevaOferta) || nuevaOferta <= 0 || nuevaOferta >= nuevoPrecio)
            ) {
                mostrarEstadoGlobal(
                    "El precio de oferta debe estar vacío o ser menor que el precio regular.",
                    true
                );
                return;
            }
            if (!Number.isInteger(nuevoStock) || nuevoStock < 0) {
                mostrarEstadoGlobal("El stock debe ser un entero mayor o igual a 0.", true);
                return;
            }

            actualizarCamposProducto(prod.id, {
                precio: nuevoPrecio,
                precioOferta: nuevaOferta,
                stock: nuevoStock
            });

            mostrarEstadoGlobal(`Cambios guardados para "${prod.nombre}".`);
            renderizarAdmin();
        });

        const btnEliminar = tr.querySelector(".btn-eliminar-prod");
        if (btnEliminar) {
            btnEliminar.addEventListener("click", () => {
                estado.cambiosAdmin.agregados = estado.cambiosAdmin.agregados.filter(
                    (p) => p.id !== prod.id
                );
                estado.cambiosAdmin.eliminadosIds.push(prod.id);
                guardarStorage(CLAVES_STORAGE.cambiosAdmin, estado.cambiosAdmin);
                combinarProductos();
                mostrarEstadoGlobal(`Producto "${prod.nombre}" eliminado.`);
                renderizarAdmin();
            });
        }

        tbody.appendChild(tr);
    });
}

async function iniciarApp() {
    estado.clientes = leerStorage(CLAVES_STORAGE.clientes, []);
    estado.clienteActivoId = leerStorage(CLAVES_STORAGE.clienteActivo, null);
    estado.carritos = leerStorage(CLAVES_STORAGE.carritos, {});
    estado.pedidos = leerStorage(CLAVES_STORAGE.pedidos, {});
    estado.cambiosAdmin = leerStorage(CLAVES_STORAGE.cambiosAdmin, {
        agregados: [],
        editados: {},
        eliminadosIds: []
    });

    configurarNavegacion();
    configurarEventosClientes();
    configurarEventosCatalogo();
    configurarFormularioAdmin();
    configurarEventoPago();
    renderizarSelectorClientes();

    const cargoOk = await cargarCatalogoBase();
    if (cargoOk) {
        poblarFiltroColecciones();
        mostrarVista("inicio");
    }
}

document.addEventListener("DOMContentLoaded", iniciarApp);