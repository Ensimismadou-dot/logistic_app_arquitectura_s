# Backend --> Gestión de Despachos

API REST desarrollada para el Proyecto Integrador de Arquitectura de Software.
Esta aplicación web fue creada por Bruno, Matias y Fabian

## Tecnologías Utilizadas
* **Lenguaje:** Python 3
* **Framework:** FastAPI
* **Servidor Web:** Uvicorn
* **Entorno de Despliegue:** Máquina Virtual Linux (Ubuntu/Debian)

## Arquitectura Implementada
Se utilizó una **Arquitectura por Capas** para separar responsabilidades:
1. **Controladores (`main.py`):** Define las rutas HTTP (GET, POST, PUT).
2. **Servicios (`services.py`):** Contiene la lógica de negocio.
3. **Repositorios (`repositories.py`):** Encargada de la persistencia de datos.

## Instrucciones de Ejecución
1. Activar el entorno virtual: `source venv/bin/activate`
2. Instalar dependencias: `pip install -r requirements.txt`
3. Iniciar el servidor: `uvicorn main:app --host 0.0.0.0 --port 8000 --reload`
4. Para ver la documentación interactiva, visita: `http://localhost:8000/docs`
