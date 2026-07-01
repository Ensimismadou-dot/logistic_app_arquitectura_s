// Configuración de la base de datos
const DB_NAME = 'LogistikProDB';
const DB_VERSION = 2; // Actualizado para soportar nueva estructura (Checkpoints, Firma, Auditoría)

class LocalDatabase {
    constructor() {
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            try {
                const request = indexedDB.open(DB_NAME, DB_VERSION);

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;
                    
                    if (!db.objectStoreNames.contains('choferes')) {
                        db.createObjectStore('choferes', { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains('vehiculos')) {
                        db.createObjectStore('vehiculos', { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains('despachos')) {
                        db.createObjectStore('despachos', { keyPath: 'codigo' });
                    }
                    if (!db.objectStoreNames.contains('sync_queue')) {
                        db.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
                    }
                };

                request.onsuccess = async (event) => {
                    this.db = event.target.result;
                    this.db.onerror = (e) => {
                        console.error('Database Error:', e.target.error);
                    };
                    try {
                        await this.seedData(); 
                    } catch(err) {
                        console.error("Error seeding data:", err);
                    }
                    resolve(this.db);
                };

                request.onerror = (event) => {
                    console.error("IndexedDB Initialization Error:", event.target.error);
                    reject(event.target.error);
                };
            } catch (error) {
                reject(error);
            }
        });
    }

    // Wrappers de IndexedDB
    async get(storeName, key) {
        return new Promise((resolve, reject) => {
            try {
                const tx = this.db.transaction(storeName, 'readonly');
                const request = tx.objectStore(storeName).get(key);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            } catch (error) {
                reject(error);
            }
        });
    }

    async getAll(storeName) {
        return new Promise((resolve, reject) => {
            try {
                const tx = this.db.transaction(storeName, 'readonly');
                const request = tx.objectStore(storeName).getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            } catch (error) {
                reject(error);
            }
        });
    }

    async put(storeName, item) {
        return new Promise((resolve, reject) => {
            try {
                const tx = this.db.transaction(storeName, 'readwrite');
                const request = tx.objectStore(storeName).put(item);
                
                request.onsuccess = () => {
                    // Dispatch Custom Event for reactivity
                    window.dispatchEvent(new CustomEvent('db-changed', { detail: { store: storeName, action: 'put', item } }));
                    resolve(request.result);
                };
                
                request.onerror = () => reject(request.error);
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(new Error('Transaction aborted'));
            } catch (error) {
                reject(error);
            }
        });
    }

    async delete(storeName, key) {
        return new Promise((resolve, reject) => {
            try {
                const tx = this.db.transaction(storeName, 'readwrite');
                const request = tx.objectStore(storeName).delete(key);
                
                request.onsuccess = () => {
                    // Dispatch Custom Event for reactivity
                    window.dispatchEvent(new CustomEvent('db-changed', { detail: { store: storeName, action: 'delete', key } }));
                    resolve(request.result);
                };
                
                request.onerror = () => reject(request.error);
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(new Error('Transaction aborted'));
            } catch (error) {
                reject(error);
            }
        });
    }

    async seedData() {
        const choferes = await this.getAll('choferes');
        if (choferes.length === 0) {
            const seedChoferes = [
                { id: 'C1', nombre: 'Juan Pérez', estado: 'Disponible' },
                { id: 'C2', nombre: 'María González', estado: 'En Ruta' },
                { id: 'C3', nombre: 'Carlos Soto', estado: 'Disponible' }
            ];
            for (let c of seedChoferes) await this.put('choferes', c);
        }

        const vehiculos = await this.getAll('vehiculos');
        if (vehiculos.length === 0) {
            const seedVehiculos = [
                { id: 'V1', patente: 'GW-PR-99', modelo: 'Great Wall Poer', capacidad: '1000kg', descripcion_vehiculo: 'Great Wall Poer, modelo 2023, motor 2.0 Turbo Diésel, 4x4, color plata, pick-up con cúpula' },
                { id: 'V2', patente: 'MH-SC-11', modelo: 'Mahindra Scorpio 2011', capacidad: '800kg', descripcion_vehiculo: 'Mahindra Scorpio, modelo 2011, motor 2.2 mHawk, SUV cerrada para reparto urbano ligero' },
                { id: 'V3', patente: 'SB-JT-93', modelo: 'Subaru Justy 1993', capacidad: '400kg', descripcion_vehiculo: 'Subaru Justy, modelo 1993, tracción integral 4WD, hatchback compacto para entregas express' }
            ];
            for (let v of seedVehiculos) await this.put('vehiculos', v);
        }

        const despachos = await this.getAll('despachos');
        if (despachos.length === 0) {
            const seedDespachos = [
                { 
                    codigo: 'STK-2026-X', 
                    choferId: "C2", 
                    vehiculoId: "V1", 
                    origen: 'Santiago', 
                    destino: 'Valparaíso', 
                    puntosControl: ['Ruta 68 - Peaje Lo Prado', 'Casablanca - Ruta 68'],
                    estado: 'En Tránsito', 
                    firma: null,
                    historialEventos: [
                        { timestamp: Date.now() - 3600000, accion: 'Orden Creada (Origen: Santiago)', usuario: 'Operador Sistema' },
                        { timestamp: Date.now() - 3500000, accion: 'Asignación de Flota (C2, V1)', usuario: 'Operador Sistema' },
                        { timestamp: Date.now() - 1000000, accion: 'Cambio Estado: En Tránsito', usuario: 'María González' }
                    ],
                    createdAt: Date.now() - 3600000, 
                    updatedAt: Date.now() 
                }
            ];
            for (let d of seedDespachos) await this.put('despachos', d);
        }
    }
}

const DB = new LocalDatabase();

/**
 * Gestor de Sincronización Offline-First (Modificado para CRUD y Auditoría)
 */
class SyncManager {
    static init() {
        window.addEventListener('online', this.handleOnline.bind(this));
        window.addEventListener('offline', this.handleOffline.bind(this));
        this.updateUIStatus();
    }

    static updateUIStatus() {
        const indicator = document.getElementById('connection-status');
        if (indicator) {
            if (navigator.onLine) {
                indicator.textContent = '● En Línea (Sincronizado)';
                indicator.className = 'status-indicator online';
            } else {
                indicator.textContent = '⚠ Offline (Guardado Local)';
                indicator.className = 'status-indicator offline';
            }
        }
    }

    static async handleOffline() {
        console.warn("[Red] Conexión perdida. Operando 100% offline.");
        this.updateUIStatus();
    }

    static async handleOnline() {
        console.info("[Red] Conexión restaurada. Sincronizando cola de acciones...");
        this.updateUIStatus();
        await this.flushQueue();
    }

    // Prevención de XSS básico
    static sanitize(input) {
        if (typeof input !== 'string') return input;
        const div = document.createElement('div');
        div.textContent = input;
        return div.innerHTML;
    }

    static sanitizePayload(payload) {
        const safe = {};
        for(let key in payload) {
            if (Array.isArray(payload[key])) {
                safe[key] = payload[key]; // Arrays (como puntosControl o historialEventos) se asumen manejados internamente
            } else {
                safe[key] = this.sanitize(payload[key]);
            }
        }
        return safe;
    }

    // Método universal para registrar mutaciones
    static async mutateEntity(action, payload) {
        const safePayload = this.sanitizePayload(payload);

        try {
            if (!navigator.onLine) {
                await DB.put('sync_queue', { action, payload: safePayload, timestamp: Date.now() });
            } else {
                try {
                    await this.simulateApiRequest(action, safePayload);
                } catch (err) {
                    await DB.put('sync_queue', { action, payload: safePayload, timestamp: Date.now() });
                }
            }

            // Lógica de Persistencia Local Inmediata
            switch (action) {
                case 'CREATE_DISPATCH':
                case 'EDIT_DISPATCH':
                    await DB.put('despachos', safePayload);
                    break;
                case 'UPDATE_STATUS':
                    const dispatch = await DB.get('despachos', safePayload.codigo);
                    if (dispatch) {
                        dispatch.estado = safePayload.estado;
                        dispatch.updatedAt = Date.now();
                        if (safePayload.firma) dispatch.firma = safePayload.firma;
                        dispatch.historialEventos.push({
                            timestamp: Date.now(),
                            accion: `Cambio Estado: ${safePayload.estado}`,
                            usuario: safePayload.usuario || 'Desconocido'
                        });
                        await DB.put('despachos', dispatch);
                    }
                    break;
                case 'DELETE_DISPATCH':
                    await DB.delete('despachos', safePayload.codigo);
                    break;
                case 'SAVE_DRIVER':
                    await DB.put('choferes', safePayload);
                    break;
                case 'DELETE_DRIVER':
                    await DB.delete('choferes', safePayload.id);
                    break;
                case 'SAVE_VEHICLE':
                    await DB.put('vehiculos', safePayload);
                    break;
                case 'DELETE_VEHICLE':
                    await DB.delete('vehiculos', safePayload.id);
                    break;
            }
        } catch (error) {
            console.error("Error mutating entity:", error);
            throw error; // Rethrow so caller knows it failed
        }
    }

    static async simulateApiRequest(action, payload) {
        const headers = new Headers({
            'Content-Type': 'application/json',
            'X-CSRF-Token': 'stk-csrf-token-enterprise',
            'Authorization': 'Bearer stk-jwt-simulated-offline'
        });

        console.log(`[API Mock] POST /api/v2/sync -> ${action}`, payload);
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                if (navigator.onLine) resolve({ status: 200, message: 'OK' });
                else reject(new Error("Red inaccesible"));
            }, 300);
        });
    }

    static async flushQueue() {
        try {
            const queue = await DB.getAll('sync_queue');
            if (queue.length === 0) return;

            for (const item of queue) {
                try {
                    await this.simulateApiRequest(item.action, item.payload);
                    await DB.delete('sync_queue', item.id);
                } catch(e) {
                    console.error(`Error de sync en Op #${item.id}`, e);
                    break; 
                }
            }
        } catch (err) {
            console.error("Error flushing sync queue", err);
        }
    }
}
