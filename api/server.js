const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
app.use(express.json());

const dbConfig = {
  host: process.env.DB_HOST || 'mysql',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'inventario',
};

async function getConnection() {
  return mysql.createConnection(dbConfig);
}

// Health check — NO modificar, lo usa el pipeline de CI
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'mini-inventario-api' });
});

// GET /productos — Devuelve todos los productos
app.get('/productos', async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const [rows] = await connection.execute('SELECT * FROM productos');
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener productos' });
  } finally {
    if (connection) await connection.end();
  }
});

// GET /productos/:id — Devuelve un producto por ID
app.get('/productos/:id', async (req, res) => {
  const id = req.params.id;
  let connection;
  try {
    connection = await getConnection();
    const [rows] = await connection.execute('SELECT * FROM productos WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el producto' });
  } finally {
    if (connection) await connection.end();
  }
});

// POST /productos — Crea un nuevo producto
app.post('/productos', async (req, res) => {
  const { nombre, descripcion, cantidad, precio } = req.body;
  if (nombre == null || cantidad == null || precio == null) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  let connection;
  try {
    connection = await getConnection();
    const [result] = await connection.execute(
      'INSERT INTO productos (nombre, descripcion, cantidad, precio) VALUES (?, ?, ?, ?)',
      [nombre, descripcion || null, cantidad, precio]
    );

    const [rows] = await connection.execute('SELECT * FROM productos WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el producto' });
  } finally {
    if (connection) await connection.end();
  }
});

// PUT /productos/:id/stock — Actualiza solo la cantidad en stock
app.put('/productos/:id/stock', async (req, res) => {
  const id = req.params.id;
  const { cantidad } = req.body;
  if (cantidad == null) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  let connection;
  try {
    connection = await getConnection();
    const [result] = await connection.execute('UPDATE productos SET cantidad = ? WHERE id = ?', [cantidad, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    const [rows] = await connection.execute('SELECT * FROM productos WHERE id = ?', [id]);
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el stock' });
  } finally {
    if (connection) await connection.end();
  }
});

// DELETE /productos/:id — Elimina un producto
app.delete('/productos/:id', async (req, res) => {
  const id = req.params.id;
  let connection;
  try {
    connection = await getConnection();
    const [result] = await connection.execute('DELETE FROM productos WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json({ mensaje: 'Producto eliminado' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el producto' });
  } finally {
    if (connection) await connection.end();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API de inventario corriendo en puerto ${PORT}`);
});