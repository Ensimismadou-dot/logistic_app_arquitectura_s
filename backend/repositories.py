import mysql.connector
from mysql.connector import Error

import os
from dotenv import load_dotenv

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", "password_segura"),
    "database": os.getenv("MYSQL_DATABASE", "sistema_despacho"),
    "port": int(os.getenv("DB_PORT", 3306)),
    "charset": "utf8mb4",
    "collation": "utf8mb4_unicode_ci"
}

class DespachoRepository:
    def _obtener_conexion(self):
        try:
            return mysql.connector.connect(**DB_CONFIG)
        except Error as e:
            print(f"Error conectando a MySQL: {e}")
            return None

    def obtener_contadores_dashboard(self):
        conexion = self._obtener_conexion()
        if not conexion: 
            return {
                "pedidos_activos": 0,
                "despachos_hoy": 0,
                "vehiculos_disp": 0,
                "stock_bajo": 0
            }
            
        cursor = conexion.cursor(dictionary=True)
        try:
            cursor.execute("SELECT COUNT(*) as total FROM despachos WHERE estado IN ('Pendiente', 'En Ruta')")
            pedidos_activos = cursor.fetchone()['total']
            
            cursor.execute("SELECT COUNT(*) as total FROM vehiculos WHERE estado = 'Disponible'")
            vehiculos_disp = cursor.fetchone()['total']
            
            return {
                "pedidos_activos": pedidos_activos,
                "despachos_hoy": pedidos_activos, # Simplificado para MVP
                "vehiculos_disp": vehiculos_disp,
                "stock_bajo": 0 # Ya no hay tabla de productos
            }
        finally:
            cursor.close()
            conexion.close()

    def listar_recientes(self):
        conexion = self._obtener_conexion()
        if not conexion: return []
        cursor = conexion.cursor(dictionary=True)
        query = """
            SELECT d.id_despacho, c.razon_social as cliente, r.origen, r.destino, v.patente as vehiculo, d.estado 
            FROM despachos d
            JOIN clientes c ON d.id_cliente = c.id_cliente
            JOIN rutas r ON d.id_ruta = r.id_ruta
            JOIN vehiculos v ON d.id_vehiculo = v.id_vehiculo
            ORDER BY d.fecha_creacion DESC
        """
        try:
            cursor.execute(query)
            return cursor.fetchall()
        finally:
            cursor.close()
            conexion.close()

    def obtener_estado_vehiculo(self, id_vehiculo):
        conexion = self._obtener_conexion()
        if not conexion: return None
        cursor = conexion.cursor(dictionary=True)
        try:
            cursor.execute("SELECT estado FROM vehiculos WHERE id_vehiculo = %s", (id_vehiculo,))
            resultado = cursor.fetchone()
            return resultado['estado'] if resultado else None
        finally:
            cursor.close()
            conexion.close()

    def crear_despacho(self, id_cliente, id_vehiculo, id_ruta, estado="Pendiente"):
        conexion = self._obtener_conexion()
        if not conexion: return None
        cursor = conexion.cursor()
        query = """
            INSERT INTO despachos (id_cliente, id_vehiculo, id_ruta, estado)
            VALUES (%s, %s, %s, %s)
        """
        try:
            cursor.execute(query, (id_cliente, id_vehiculo, id_ruta, estado))
            conexion.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Error ejecutando INSERT: {e}")
            return None
        finally:
            cursor.close()
            conexion.close()

    def actualizar_estado_despacho(self, id_despacho, nuevo_estado):
        conexion = self._obtener_conexion()
        if not conexion: return False
        cursor = conexion.cursor()
        query = "UPDATE despachos SET estado = %s WHERE id_despacho = %s"
        try:
            cursor.execute(query, (nuevo_estado, id_despacho))
            conexion.commit()
            return cursor.rowcount > 0
        except Error as e:
            print(f"Error ejecutando UPDATE: {e}")
            return False
        finally:
            cursor.close()
            conexion.close()

    # --- CLIENTES ---
    def listar_clientes(self):
        conexion = self._obtener_conexion()
        if not conexion: return []
        cursor = conexion.cursor(dictionary=True)
        try:
            cursor.execute("SELECT id_cliente as id, razon_social as nombre FROM clientes")
            return cursor.fetchall()
        finally:
            cursor.close()
            conexion.close()

    def crear_cliente(self, razon_social):
        conexion = self._obtener_conexion()
        if not conexion: return None
        cursor = conexion.cursor()
        try:
            cursor.execute("INSERT INTO clientes (razon_social) VALUES (%s)", (razon_social,))
            conexion.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Error insertando cliente: {e}")
            return None
        finally:
            cursor.close()
            conexion.close()

    # --- VEHICULOS ---
    def listar_vehiculos(self):
        conexion = self._obtener_conexion()
        if not conexion: return []
        cursor = conexion.cursor(dictionary=True)
        try:
            cursor.execute("SELECT id_vehiculo as id, patente as placa, estado, descripcion_vehiculo, descripcion_vehiculo as descripcion FROM vehiculos")
            return cursor.fetchall()
        finally:
            cursor.close()
            conexion.close()

    def crear_vehiculo(self, patente, estado, descripcion_vehiculo=None):
        conexion = self._obtener_conexion()
        if not conexion: return None
        cursor = conexion.cursor()
        try:
            cursor.execute("INSERT INTO vehiculos (patente, estado, descripcion_vehiculo) VALUES (%s, %s, %s)", (patente, estado, descripcion_vehiculo))
            conexion.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Error insertando vehiculo: {e}")
            return None
        finally:
            cursor.close()
            conexion.close()

    def actualizar_vehiculo(self, id_vehiculo, patente, estado, descripcion_vehiculo=None):
        conexion = self._obtener_conexion()
        if not conexion: return False
        cursor = conexion.cursor()
        try:
            cursor.execute("UPDATE vehiculos SET patente = %s, estado = %s, descripcion_vehiculo = %s WHERE id_vehiculo = %s", (patente, estado, descripcion_vehiculo, id_vehiculo))
            conexion.commit()
            return cursor.rowcount > 0
        except Error as e:
            print(f"Error actualizando vehiculo: {e}")
            return False
        finally:
            cursor.close()
            conexion.close()

    # --- RUTAS ---
    def listar_rutas(self):
        conexion = self._obtener_conexion()
        if not conexion: return []
        cursor = conexion.cursor(dictionary=True)
        try:
            cursor.execute("SELECT id_ruta as id, origen, destino FROM rutas")
            return cursor.fetchall()
        finally:
            cursor.close()
            conexion.close()

    def crear_ruta(self, origen, destino):
        conexion = self._obtener_conexion()
        if not conexion: return None
        cursor = conexion.cursor()
        try:
            cursor.execute("INSERT INTO rutas (origen, destino) VALUES (%s, %s)", (origen, destino))
            conexion.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Error insertando ruta: {e}")
            return None
        finally:
            cursor.close()
            conexion.close()
