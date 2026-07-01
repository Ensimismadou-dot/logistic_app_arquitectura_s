CREATE DATABASE IF NOT EXISTS sistema_despacho CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sistema_despacho;

CREATE TABLE clientes (
    id_cliente INT AUTO_INCREMENT PRIMARY KEY,
    razon_social VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vehiculos (
    id_vehiculo INT AUTO_INCREMENT PRIMARY KEY,
    patente VARCHAR(10) NOT NULL UNIQUE,
    estado VARCHAR(50) DEFAULT 'Disponible',
    descripcion_vehiculo TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rutas (
    id_ruta INT AUTO_INCREMENT PRIMARY KEY,
    origen VARCHAR(100) NOT NULL,
    destino VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE despachos (
    id_despacho INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    id_vehiculo INT NOT NULL,
    id_ruta INT NOT NULL,
    estado VARCHAR(50) NOT NULL DEFAULT 'Pendiente',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente),
    FOREIGN KEY (id_vehiculo) REFERENCES vehiculos(id_vehiculo),
    FOREIGN KEY (id_ruta) REFERENCES rutas(id_ruta)
) ENGINE=InnoDB;

ALTER TABLE despachos AUTO_INCREMENT = 2656;

-- Datos de prueba para verificar la conexión y la UI
INSERT INTO clientes (razon_social) VALUES ('Transportes Gallardo S.A.'), ('Comercial Coquimbana Ltda.');
INSERT INTO vehiculos (patente, estado, descripcion_vehiculo) VALUES ('GW-PR-15', 'Disponible', 'Peugeot Partner, modelo 2022, cilindrada 1.2, 4x2, color blanco, furgón de carga'), ('AB-CD-12', 'En Ruta', 'Mercedes-Benz Sprinter 2021, furgón de carga 1500kg');
INSERT INTO rutas (origen, destino) VALUES ('La Serena', 'Chañaral'), ('Santiago', 'Diego de Almagro');
INSERT INTO despachos (id_cliente, id_vehiculo, id_ruta, estado) 
VALUES (1, 2, 1, 'En Ruta'), (2, 1, 2, 'Pendiente');