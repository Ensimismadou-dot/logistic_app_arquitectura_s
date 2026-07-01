from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional
from services import DespachoService

class UTF8JSONResponse(JSONResponse):
    media_type = "application/json; charset=utf-8"

app = FastAPI(
    title="API de Gestión de Despachos",
    description="Backend desarrollado para el Proyecto Integrador de Arquitectura de Software",
    version="1.0.0",
    default_response_class=UTF8JSONResponse
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Permitimos todo para máxima portabilidad local
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

despacho_service = DespachoService()

# --- MODELOS PYDANTIC ---
class NuevoCliente(BaseModel):
    razon_social: str

class NuevaRuta(BaseModel):
    origen: str
    destino: str

class NuevoVehiculo(BaseModel):
    patente: str
    estado: str = "Disponible"
    descripcion_vehiculo: Optional[str] = None

class NuevoPedido(BaseModel):
    id_cliente: int
    id_vehiculo: int
    id_ruta: int
    estado: str = "Pendiente"

class EstadoUpdate(BaseModel):
    estado: str

# --- ENDPOINTS GET ---
@app.get("/api/dashboard/resumen")
def get_resumen():
    return despacho_service.obtener_resumen_dashboard()

@app.get("/api/despachos/recientes")
def get_despachos_recientes():
    return despacho_service.obtener_tabla_principal()

@app.get("/api/clientes")
def get_clientes():
    return despacho_service.obtener_clientes()

@app.get("/api/rutas")
def get_rutas():
    return despacho_service.obtener_rutas()

@app.get("/api/vehiculos")
def get_vehiculos():
    return despacho_service.obtener_vehiculos()

@app.get("/api/sistema/estado")
def get_estado_sistema():
    return {
        "api_rutas_operativa": True,
        "base_data_conectada": True,
        "mensajes": "Servidor backend respondiendo correctamente"
    }

# --- ENDPOINTS POST ---
@app.post("/api/clientes", status_code=status.HTTP_201_CREATED)
def crear_cliente(cliente: NuevoCliente):
    return despacho_service.procesar_nuevo_cliente(cliente)

@app.post("/api/rutas", status_code=status.HTTP_201_CREATED)
def crear_ruta(ruta: NuevaRuta):
    return despacho_service.procesar_nueva_ruta(ruta)

@app.post("/api/vehiculos", status_code=status.HTTP_201_CREATED)
def crear_vehiculo(vehiculo: NuevoVehiculo):
    return despacho_service.procesar_nuevo_vehiculo(vehiculo)

@app.post("/api/pedidos", status_code=status.HTTP_201_CREATED)
def crear_pedido(pedido: NuevoPedido):
    return despacho_service.procesar_nuevo_despacho(pedido)

# --- ENDPOINTS PUT ---
@app.put("/api/pedidos/{id_despacho}/estado")
def actualizar_estado_despacho(id_despacho: int, payload: EstadoUpdate):
    return despacho_service.procesar_actualizacion_estado(id_despacho, payload.estado)

@app.put("/api/vehiculos/{id_vehiculo}")
def actualizar_vehiculo(id_vehiculo: int, vehiculo: NuevoVehiculo):
    return despacho_service.procesar_actualizacion_vehiculo(id_vehiculo, vehiculo)
