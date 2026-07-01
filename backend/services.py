from repositories import DespachoRepository
from fastapi import HTTPException

class DespachoService:
    def __init__(self):
        self.repository = DespachoRepository()

    def obtener_resumen_dashboard(self):
        return self.repository.obtener_contadores_dashboard()

    def obtener_tabla_principal(self):
        return self.repository.listar_recientes()

    def obtener_clientes(self):
        return self.repository.listar_clientes()

    def obtener_rutas(self):
        return self.repository.listar_rutas()

    def obtener_vehiculos(self):
        return self.repository.listar_vehiculos()

    def procesar_nuevo_cliente(self, datos):
        nuevo_id = self.repository.crear_cliente(datos.razon_social)
        if not nuevo_id:
            raise HTTPException(status_code=500, detail="Error interno al crear el cliente.")
        return {"mensaje": "Cliente creado exitosamente", "id": nuevo_id}

    def procesar_nueva_ruta(self, datos):
        nuevo_id = self.repository.crear_ruta(datos.origen, datos.destino)
        if not nuevo_id:
            raise HTTPException(status_code=500, detail="Error interno al crear la ruta.")
        return {"mensaje": "Ruta creada exitosamente", "id": nuevo_id}

    def procesar_nuevo_vehiculo(self, datos):
        nuevo_id = self.repository.crear_vehiculo(datos.patente, datos.estado, getattr(datos, 'descripcion_vehiculo', None))
        if not nuevo_id:
            raise HTTPException(status_code=500, detail="Error interno al crear el vehículo.")
        return {"mensaje": "Vehículo creado exitosamente", "id": nuevo_id}

    def procesar_actualizacion_vehiculo(self, id_vehiculo, datos):
        exito = self.repository.actualizar_vehiculo(id_vehiculo, datos.patente, datos.estado, getattr(datos, 'descripcion_vehiculo', None))
        if not exito:
            raise HTTPException(status_code=500, detail="Error interno al actualizar el vehículo.")
        return {"mensaje": "Vehículo actualizado exitosamente", "id": id_vehiculo}

    def procesar_nuevo_despacho(self, datos):
        """Aplica reglas de negocio antes de crear un despacho."""
        estado_vehiculo = self.repository.obtener_estado_vehiculo(datos.id_vehiculo)
        
        if not estado_vehiculo:
            raise HTTPException(status_code=404, detail="El vehículo indicado no existe.")
            
        if estado_vehiculo == "En Ruta":
            raise HTTPException(status_code=400, detail="El vehículo ya se encuentra despachando.")

        if estado_vehiculo == "Mantenimiento":
            raise HTTPException(status_code=400, detail="El vehículo está en mantenimiento.")

        nuevo_id = self.repository.crear_despacho(
            datos.id_cliente,
            datos.id_vehiculo,
            datos.id_ruta,
            datos.estado
        )

        if not nuevo_id:
            raise HTTPException(status_code=500, detail="Error al guardar el despacho.")

        # Si el pedido quedó "En Ruta", podríamos actualizar el estado del vehículo, pero para el MVP lo dejamos simple
        return {
            "mensaje": "Despacho creado exitosamente",
            "id_despacho": nuevo_id
        }

    def procesar_actualizacion_estado(self, id_despacho, nuevo_estado):
        estados_permitidos = ["Pendiente", "En Ruta", "Entregado"]
        if nuevo_estado not in estados_permitidos:
            raise HTTPException(status_code=400, detail=f"Estado inválido. Debe ser uno de: {estados_permitidos}")

        exito = self.repository.actualizar_estado_despacho(id_despacho, nuevo_estado)
        
        if not exito:
            raise HTTPException(status_code=404, detail="No se encontró el despacho indicado.")

        return {"mensaje": f"El despacho #{id_despacho} ha sido actualizado a '{nuevo_estado}'."}
