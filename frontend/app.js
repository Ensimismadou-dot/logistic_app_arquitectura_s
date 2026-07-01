/**
 * App Lógica Central - SISTEMA DESPACHO LOGISTIC (SaaS)
 */
class App {
    static async init() {
        SyncManager.init();
        this.initSPA();
        this.bindGlobalEvents();
        await this.loadAllData();
        this.registerServiceWorker();
    }

    static initSPA() {
        const navBtns = document.querySelectorAll('.nav-btn');
        navBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetLi = e.target.closest('li');
                if(!targetLi) return;
                
                navBtns.forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.app-module').forEach(m => m.classList.remove('active'));
                
                targetLi.classList.add('active');
                const targetId = targetLi.getAttribute('data-target');
                document.getElementById(targetId).classList.add('active');
                
                // Set the page title purely textual
                document.getElementById('page-title-display').textContent = targetLi.getAttribute('data-title');

                if (targetId === 'module-driver') {
                    const currentDriver = document.getElementById('driver-selector').value;
                    if (currentDriver) this.renderDriverTasks(currentDriver);
                }
            });
        });
    }

    static async loadAllData() {
        await this.loadOperatorData();
        await this.loadFleetData();
    }

    static bindGlobalEvents() {
        // [REACTIVIDAD] Evento Global
        window.addEventListener('db-changed', async (e) => {
            console.log(`[Reactivity] State updated. Re-rendering UI... (Store: ${e.detail.store})`);
            await this.loadAllData();
            
            // Refresh driver tasks if module-driver is active
            const currentDriver = document.getElementById('driver-selector').value;
            if (currentDriver) {
                this.renderDriverTasks(currentDriver);
            }
        });

        // [OPERADOR] Búsqueda en Tiempo Real
        const searchInput = document.getElementById('search-dispatch');
        if (searchInput) {
            searchInput.addEventListener('keyup', (e) => {
                const filter = e.target.value.toLowerCase();
                const rows = document.querySelectorAll('#operator-dispatches-body tr');
                rows.forEach(row => {
                    const text = row.textContent.toLowerCase();
                    row.style.display = text.includes(filter) ? '' : 'none';
                });
            });
        }

        // [OPERADOR] Crear Despacho
        document.getElementById('form-new-dispatch').addEventListener('submit', async (e) => {
            e.preventDefault();
            const choferId = document.getElementById('disp-driver').value;
            const vehiculoId = document.getElementById('disp-vehicle').value;
            
            // [INTEGRIDAD] Validación estricta
            if (!choferId || !vehiculoId) {
                alert("Operación denegada: Debe seleccionar un Chofer y un Vehículo válidos para crear un despacho.");
                return;
            }

            try {
                const payload = {
                    codigo: `STK-${new Date().getFullYear()}-${Math.floor(Math.random()*9000+1000)}`,
                    origen: document.getElementById('disp-origin').value.trim(),
                    destino: document.getElementById('disp-dest').value.trim(),
                    choferId: choferId,
                    vehiculoId: vehiculoId,
                    puntosControl: [], 
                    estado: 'Recibido',
                    firma: null,
                    historialEventos: [{ timestamp: Date.now(), accion: 'Orden Creada', usuario: 'Administrador' }],
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };
                await SyncManager.mutateEntity('CREATE_DISPATCH', payload);
                e.target.reset();
                alert(`Orden Creada Exitosamente: ${payload.codigo}`);
            } catch (err) {
                alert("Fallo al crear despacho.");
                console.error(err);
            }
        });

        // [FLOTA] Formularios CRUD
        document.getElementById('form-driver').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const id = document.getElementById('driver-id').value || `C${Date.now()}`;
                const nombre = document.getElementById('driver-name').value.trim();
                await SyncManager.mutateEntity('SAVE_DRIVER', { id, nombre, estado: 'Disponible' });
                this.closeModals();
            } catch (err) {
                console.error(err);
            }
        });

        document.getElementById('form-vehicle').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const id = document.getElementById('vehicle-id').value || `V${Date.now()}`;
                await SyncManager.mutateEntity('SAVE_VEHICLE', {
                    id,
                    patente: document.getElementById('vehicle-plate').value.trim(),
                    modelo: document.getElementById('vehicle-model').value.trim(),
                    capacidad: document.getElementById('vehicle-capacity').value.trim(),
                    descripcion_vehiculo: document.getElementById('vehicle-desc').value.trim()
                });
                this.closeModals();
            } catch (err) {
                console.error(err);
            }
        });

        // [DESPACHOS] Edición
        document.getElementById('form-edit-dispatch').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const codigo = document.getElementById('edit-disp-codigo').value;
                const dispatch = await DB.get('despachos', codigo);
                if (!dispatch) return;

                dispatch.origen = document.getElementById('edit-disp-origin').value.trim();
                dispatch.destino = document.getElementById('edit-disp-dest').value.trim();
                dispatch.choferId = document.getElementById('edit-disp-driver').value;
                dispatch.vehiculoId = document.getElementById('edit-disp-vehicle').value;
                
                const checks = document.getElementById('edit-disp-checkpoints').value;
                dispatch.puntosControl = checks ? checks.split(',').map(s => s.trim()).filter(Boolean) : [];
                
                dispatch.historialEventos.push({ timestamp: Date.now(), accion: 'Modificación de Ruta/Asignación', usuario: 'Administrador' });
                dispatch.updatedAt = Date.now();

                await SyncManager.mutateEntity('EDIT_DISPATCH', dispatch);
                this.closeModals();
            } catch (err) {
                console.error(err);
            }
        });

        // [CLIENTE] Tracking
        document.getElementById('btn-track').addEventListener('click', async () => {
            try {
                const code = document.getElementById('tracking-input').value.trim().toUpperCase();
                if (code) this.renderTracking(await DB.get('despachos', code));
            } catch (err) {
                console.error(err);
            }
        });

        // [CHOFER] Selector (Actualiza el perfil y las tareas)
        document.getElementById('driver-selector').addEventListener('change', (e) => {
            this.renderDriverTasks(e.target.value);
        });

        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if (e.target.id === 'modal-overlay') this.closeModals();
        });
    }

    // ==========================================
    // RENDERIZADO DASHBOARD Y TABLAS
    // ==========================================
    static async loadOperatorData() {
        const choferes = await DB.getAll('choferes');
        const vehiculos = await DB.getAll('vehiculos');
        const despachos = await DB.getAll('despachos');

        // Selects
        const dOpts = choferes.map(c => `<option value="${c.id}">${c.nombre}</option>`).join('');
        const vOpts = vehiculos.map(v => `<option value="${v.id}">${v.modelo} (${v.patente})</option>`).join('');
        
        // Mantener valores seleccionados previos si existieran
        const currentDispDriver = document.getElementById('disp-driver').value;
        const currentDispVehicle = document.getElementById('disp-vehicle').value;

        document.getElementById('disp-driver').innerHTML = dOpts;
        document.getElementById('disp-vehicle').innerHTML = vOpts;
        document.getElementById('edit-disp-driver').innerHTML = dOpts;
        document.getElementById('edit-disp-vehicle').innerHTML = vOpts;
        
        const currentDriverSelector = document.getElementById('driver-selector').value;
        document.getElementById('driver-selector').innerHTML = '<option value="">-- Seleccione un Conductor --</option>' + dOpts;
        if (currentDriverSelector) document.getElementById('driver-selector').value = currentDriverSelector;

        if (currentDispDriver && choferes.find(c => c.id === currentDispDriver)) document.getElementById('disp-driver').value = currentDispDriver;
        if (currentDispVehicle && vehiculos.find(v => v.id === currentDispVehicle)) document.getElementById('disp-vehicle').value = currentDispVehicle;

        // Tabla Operador
        const tbody = document.getElementById('operator-dispatches-body');
        tbody.innerHTML = '';
        
        despachos.sort((a,b) => b.createdAt - a.createdAt).forEach(d => {
            const driver = choferes.find(c => c.id === d.choferId)?.nombre || 'No Asignado';
            const vehicle = vehiculos.find(v => v.id === d.vehiculoId);
            
            const vehicleHtml = vehicle 
                ? `<div><strong>${driver}</strong><br><small style="color:#64748b;">${vehicle.modelo} (${vehicle.patente})</small></div>`
                : 'Sin Asignar';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${d.codigo}</strong></td>
                <td>${d.origen} ➔ ${d.puntosControl.length ? `[${d.puntosControl.length} ptos] ➔ ` : ''}${d.destino}</td>
                <td>${vehicleHtml}</td>
                <td><span class="badge status-${d.estado.replace(' ', '-').toLowerCase()}">${d.estado}</span></td>
                <td class="action-buttons">
                    <button class="btn btn-outline btn-sm" onclick="App.viewDetails('${d.codigo}')">Auditar</button>
                    <button class="btn btn-yellow btn-sm" onclick="App.openEditDispatch('${d.codigo}')">Editar</button>
                    <button class="btn btn-outline btn-sm" onclick="App.printLabel('${d.codigo}')">Imprimir</button>
                    <button class="btn btn-danger btn-sm" onclick="App.deleteDispatch('${d.codigo}')">Borrar</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    static async loadFleetData() {
        const choferes = await DB.getAll('choferes');
        const vehiculos = await DB.getAll('vehiculos');

        const tbD = document.getElementById('fleet-drivers-body');
        tbD.innerHTML = choferes.map(c => `
            <tr>
                <td><strong>${c.id}</strong></td>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                        <span>${c.nombre}</span>
                    </div>
                </td>
                <td><span class="badge status-entregado">${c.estado}</span></td>
                <td class="action-buttons">
                    <button class="btn btn-outline btn-sm" onclick="App.openDriverModal('${c.id}')">Editar</button>
                    <button class="btn btn-danger btn-sm" onclick="App.deleteDriver('${c.id}')">Eliminar</button>
                </td>
            </tr>
        `).join('');

        const tbV = document.getElementById('fleet-vehicles-body');
        tbV.innerHTML = vehiculos.map(v => `
            <tr>
                <td><strong>${v.patente}</strong></td>
                <td>
                    <div style="display:flex; align-items:flex-start; gap:10px;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-top:2px; flex-shrink:0;"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                        <div>
                            <div style="font-weight: 600; color: #0f172a;">${v.modelo}</div>
                            ${(v.descripcion_vehiculo || v.descripcion) ? `<div style="font-size: 0.85rem; color: #64748b; margin-top: 3px; max-width: 380px; line-height: 1.3;">${v.descripcion_vehiculo || v.descripcion}</div>` : ''}
                        </div>
                    </div>
                </td>
                <td><span style="background:#f1f5f9; padding:4px 8px; border-radius:4px; font-weight:500;">${v.capacidad}</span></td>
                <td class="action-buttons">
                    <button class="btn btn-outline btn-sm" onclick="App.openVehicleModal('${v.id}')">Editar</button>
                    <button class="btn btn-danger btn-sm" onclick="App.deleteVehicle('${v.id}')">Eliminar</button>
                </td>
            </tr>
        `).join('');
    }

    // ==========================================
    // LÓGICA DEL CHOFER (Perfil Visual + Tareas)
    // ==========================================
    static activeDispatchCodeForSignature = null;
    static ctx = null;
    static isDrawing = false;

    static async renderDriverTasks(driverId) {
        const container = document.getElementById('driver-tasks');
        const profileCard = document.getElementById('driver-profile-card');
        container.innerHTML = '';
        
        if (!driverId) {
            profileCard.classList.add('hidden');
            return;
        }

        const driver = await DB.get('choferes', driverId);
        document.getElementById('profile-driver-name').textContent = driver ? driver.nombre.toUpperCase() : 'DESCONOCIDO';

        const despachos = (await DB.getAll('despachos')).filter(d => d.choferId === driverId && d.estado !== 'Entregado');
        
        if (!despachos.length) {
            document.getElementById('profile-vehicle-model').textContent = "Sin Vehículo Asignado";
            document.getElementById('profile-vehicle-plate').textContent = "No hay rutas activas en progreso.";
            profileCard.classList.remove('hidden');
            container.innerHTML = '<div class="card" style="text-align:center; padding:40px;"><p style="font-weight:700; color:#10b981; font-size:1.1rem;">✔ Ruta Completada. No hay despachos pendientes.</p></div>';
            return;
        }

        const activeVehicle = await DB.get('vehiculos', despachos[0].vehiculoId);
        if(activeVehicle) {
            document.getElementById('profile-vehicle-model').textContent = activeVehicle.modelo;
            document.getElementById('profile-vehicle-plate').textContent = `Patente: ${activeVehicle.patente}`;
        }
        profileCard.classList.remove('hidden');

        despachos.forEach(d => {
            const isRecibido = d.estado === 'Recibido';
            const btnHtml = isRecibido 
                ? `<button onclick="App.driverChangeStatus('${d.codigo}', 'En Tránsito')" class="btn btn-yellow btn-block">Empezar Ruta ➔</button>`
                : `<button onclick="App.openSignatureModal('${d.codigo}')" class="btn btn-block" style="background:#10b981; color:white;">Confirmar Entrega ✓</button>`;
            
            const card = document.createElement('div');
            card.className = 'task-card';
            card.innerHTML = `
                <div class="task-header">
                    <h4>ID: ${d.codigo}</h4>
                    <span class="badge status-${d.estado.replace(' ', '-').toLowerCase()}">${d.estado}</span>
                </div>
                <div class="task-body">
                    <strong>Ruta a seguir:</strong><br>
                    ${d.origen} ➔ ${d.destino}<br>
                    ${d.puntosControl.length > 0 ? `<div style="margin-top:10px; color:#0f172a; font-weight:600; font-size:0.9rem;">📍 Puntos de Control: ${d.puntosControl.join(' ➔ ')}</div>` : ''}
                </div>
                ${btnHtml}
            `;
            container.appendChild(card);
        });
    }

    static async driverChangeStatus(codigo, estado) {
        try {
            const driverName = document.getElementById('driver-selector').options[document.getElementById('driver-selector').selectedIndex].text;
            await SyncManager.mutateEntity('UPDATE_STATUS', { codigo, estado, usuario: driverName });
            // Remove calls to await this.loadAllData() because it's handled by db-changed event
        } catch (err) {
            console.error("Failed changing status:", err);
            alert("Hubo un error al cambiar el estado.");
        }
    }

    // Canvas Firma
    static openSignatureModal(codigo) {
        this.activeDispatchCodeForSignature = codigo;
        this.showModal('modal-signature');
        
        const canvas = document.getElementById('signature-pad');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width; 
        canvas.height = 200;
        
        this.ctx = canvas.getContext('2d');
        this.ctx.lineWidth = 3; this.ctx.lineCap = 'round'; this.ctx.strokeStyle = '#0A2240';
        this.clearSignature();

        const start = (e) => { this.isDrawing = true; this.ctx.beginPath(); this.ctx.moveTo(this.getX(e), this.getY(e)); };
        const draw = (e) => { if (!this.isDrawing) return; e.preventDefault(); this.ctx.lineTo(this.getX(e), this.getY(e)); this.ctx.stroke(); };
        const stop = () => { this.isDrawing = false; };

        canvas.onmousedown = start; canvas.onmousemove = draw; canvas.onmouseup = stop; canvas.onmouseout = stop;
        canvas.ontouchstart = start; canvas.ontouchmove = draw; canvas.ontouchend = stop;
    }
    static getX(e) { return (e.touches ? e.touches[0].clientX : e.clientX) - document.getElementById('signature-pad').getBoundingClientRect().left; }
    static getY(e) { return (e.touches ? e.touches[0].clientY : e.clientY) - document.getElementById('signature-pad').getBoundingClientRect().top; }
    static clearSignature() { if(this.ctx) this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height); }
    
    static async saveSignature() {
        try {
            const firmaBase64 = document.getElementById('signature-pad').toDataURL('image/png');
            const driverName = document.getElementById('driver-selector').options[document.getElementById('driver-selector').selectedIndex].text;
            
            await SyncManager.mutateEntity('UPDATE_STATUS', { 
                codigo: this.activeDispatchCodeForSignature, estado: 'Entregado', firma: firmaBase64, usuario: driverName
            });
            
            this.closeModals();
        } catch (err) {
            console.error("Error saving signature", err);
            alert("No se pudo guardar la firma.");
        }
    }

    // ==========================================
    // MODALES Y UTILIDADES
    // ==========================================
    static showModal(id) {
        document.querySelectorAll('.modal-content').forEach(m => m.classList.add('hidden-modal'));
        document.getElementById(id).classList.remove('hidden-modal');
        document.getElementById('modal-overlay').classList.add('active');
    }
    static closeModals() { document.getElementById('modal-overlay').classList.remove('active'); }

    static async openDriverModal(id = null) {
        document.getElementById('form-driver').reset(); document.getElementById('driver-id').value = '';
        if (id && typeof id === 'string') {
            const d = await DB.get('choferes', id);
            document.getElementById('driver-id').value = d.id; document.getElementById('driver-name').value = d.nombre;
        }
        this.showModal('modal-driver');
    }

    static async openVehicleModal(id = null) {
        document.getElementById('form-vehicle').reset(); document.getElementById('vehicle-id').value = '';
        document.getElementById('vehicle-desc').value = '';
        if (id && typeof id === 'string') {
            const v = await DB.get('vehiculos', id);
            document.getElementById('vehicle-id').value = v.id; document.getElementById('vehicle-plate').value = v.patente;
            document.getElementById('vehicle-model').value = v.modelo; document.getElementById('vehicle-capacity').value = v.capacidad;
            document.getElementById('vehicle-desc').value = v.descripcion_vehiculo || v.descripcion || '';
        }
        this.showModal('modal-vehicle');
    }

    static async deleteDriver(id) { 
        if(confirm("¿Seguro que desea eliminar el registro de este chofer?")) { 
            try { await SyncManager.mutateEntity('DELETE_DRIVER', {id}); } 
            catch(err) { console.error(err); alert("Error al eliminar"); }
        } 
    }
    static async deleteVehicle(id) { 
        if(confirm("¿Seguro que desea eliminar este vehículo?")) { 
            try { await SyncManager.mutateEntity('DELETE_VEHICLE', {id}); }
            catch(err) { console.error(err); alert("Error al eliminar"); }
        } 
    }
    static async deleteDispatch(codigo) { 
        if(confirm("¿Desea cancelar y eliminar este despacho de la plataforma?")) { 
            try { await SyncManager.mutateEntity('DELETE_DISPATCH', {codigo}); }
            catch(err) { console.error(err); alert("Error al eliminar"); }
        } 
    }

    static async openEditDispatch(codigo) {
        try {
            const d = await DB.get('despachos', codigo);
            if(!d) return;
            document.getElementById('edit-disp-codigo').value = d.codigo; document.getElementById('edit-disp-origin').value = d.origen;
            document.getElementById('edit-disp-dest').value = d.destino; document.getElementById('edit-disp-checkpoints').value = d.puntosControl.join(', ');
            document.getElementById('edit-disp-driver').value = d.choferId; document.getElementById('edit-disp-vehicle').value = d.vehiculoId;
            this.showModal('modal-edit-dispatch');
        } catch(err) {
            console.error(err);
        }
    }

    static async viewDetails(codigo) {
        try {
            const d = await DB.get('despachos', codigo);
            if(!d) return;
            
            let html = `<div style="background:#f1f5f9; padding:20px; border-radius:8px; margin-bottom:25px; border:1px solid #e2e8f0;">
                <p style="margin:0 0 10px 0;"><strong>Tracking:</strong> ${d.codigo}</p>
                <p style="margin:0 0 10px 0;"><strong>Ruta:</strong> ${d.origen} ➔ ${d.destino}</p>
                <p style="margin:0;"><strong>Estado:</strong> <span class="badge status-${d.estado.replace(' ','-').toLowerCase()}">${d.estado}</span></p>
            </div>`;
            
            html += `<h4 style="margin-bottom:15px; color:#0A2240;">Historial de Eventos Seguros</h4><ul class="audit-list">`;
            d.historialEventos.forEach(ev => {
                html += `<li><strong>${ev.accion}</strong> <br><span style="font-size:0.85rem; color:#64748b;">${new Date(ev.timestamp).toLocaleString()} - Responsable: ${ev.usuario}</span></li>`;
            });
            html += `</ul>`;

            if (d.firma) {
                html += `<h4 style="margin-top:25px; border-top:1px solid #e2e8f0; padding-top:20px; color:#0A2240;">Conformidad de Recepción</h4>`;
                html += `<img src="${d.firma}" style="max-width:100%; border:2px dashed #cbd5e1; border-radius:8px; margin-top:10px;" alt="Firma Electrónica Autorizada">`;
            }

            document.getElementById('details-content').innerHTML = html;
            this.showModal('modal-details');
        } catch(err) {
            console.error(err);
        }
    }

    // Impresión y Tracking Textual
    static generateBarcodeHTML() {
        let html = '';
        for(let i=0; i<45; i++) { html += `<div class="bar-${Math.floor(Math.random()*4)+1}"></div>`; }
        return html;
    }

    static async printLabel(codigo) {
        try {
            const d = await DB.get('despachos', codigo);
            const v = await DB.get('vehiculos', d.vehiculoId);
            
            document.getElementById('print-label-container').innerHTML = `
                <div class="label-box">
                    <div class="label-header">SISTEMA DESPACHO LOGISTIC - GUÍA DE TRANSPORTE</div>
                    <div class="label-row"><strong>Tracking ID:</strong> <span>${d.codigo}</span></div>
                    <div class="label-row"><strong>Origen:</strong> <span>${d.origen}</span></div>
                    <div class="label-row"><strong>Destino Final:</strong> <span>${d.destino}</span></div>
                    <div class="label-row"><strong>Ruta Intermedia:</strong> <span>${d.puntosControl.length ? d.puntosControl.join(', ') : 'Directo'}</span></div>
                    <div class="label-row"><strong>Recurso de Flota:</strong> <span>${v ? `${v.modelo} (${v.capacidad})` : 'No Registrado'}</span></div>
                    <div class="css-barcode">${this.generateBarcodeHTML()}</div>
                    <div class="label-footer">DOCUMENTO GENERADO OFFLINE - VÁLIDO PARA TRÁNSITO NACIONAL</div>
                </div>
            `;
            window.print();
        } catch(err) {
            console.error(err);
        }
    }

    static renderTracking(dispatch) {
        if (!dispatch) return alert('Código Inexistente en la base de datos local.');
        document.getElementById('tracking-result').classList.remove('hidden');
        document.getElementById('tracking-code-display').textContent = `Estado de: ${dispatch.codigo}`;

        const container = document.getElementById('tracking-timeline-container');
        container.innerHTML = ''; 
        
        const steps = [
            { label: `Recibido en Origen: ${dispatch.origen}` },
            ...dispatch.puntosControl.map(p => ({ label: `Punto de Control: ${p}` })),
            { label: `Destino: ${dispatch.destino} (${dispatch.estado === 'Entregado' ? 'Entregado' : 'Pendiente'})` }
        ];

        let isActive = true;
        steps.forEach((step, index) => {
            if (dispatch.estado === 'Recibido' && index > 0) isActive = false;
            if (dispatch.estado === 'En Tránsito' && index === steps.length - 1) isActive = false;
            if (dispatch.estado === 'Entregado') isActive = true;

            if (index > 0) {
                const line = document.createElement('div');
                line.className = `timeline-line ${isActive ? 'active' : ''}`;
                container.appendChild(line);
            }
            const node = document.createElement('div');
            node.className = `timeline-node ${isActive ? 'active' : ''}`;
            node.innerHTML = `<div class="node-circle"></div><div class="node-label">${step.label}</div>`;
            container.appendChild(node);
        });
    }

    static registerServiceWorker() {
        if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    try { await DB.init(); App.init(); } 
    catch (e) { document.body.innerHTML = `<div style="padding:40px; text-align:center; color:#dc2626; font-family:sans-serif;"><h2>Fallo de Carga de Base de Datos</h2><p>Asegúrese de cargar este archivo a través de un servidor HTTP local (ej: Live Server o Python http.server) para permitir el uso de IndexedDB.</p></div>`; }
});
