const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai'); // <-- 1. Importar la IA
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json()); 

// 2. Inicializar la IA con tu clave del .env
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function iniciarBaseDeDatos() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS mensajes_chat (
                id SERIAL PRIMARY KEY,
                remitente VARCHAR(50) DEFAULT 'Visitante',
                mensaje TEXT NOT NULL,
                fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("✅ Base de datos lista.");
    } catch (error) {
        console.error("❌ Error de BD:", error);
    }
}
iniciarBaseDeDatos();

// Ruta principal del Chat con IA
app.post('/api/chat', async (req, res) => {
    const mensajeUsuario = req.body.mensaje;

    try {
        // Guardar el mensaje del visitante en PostgreSQL
        await pool.query('INSERT INTO mensajes_chat (mensaje) VALUES ($1)', [mensajeUsuario]);

        // 3. Pedirle la respuesta a Gemini
        const response = await ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: mensajeUsuario,
            config: {
                // Aquí le das la personalidad y los datos del portafolio
                systemInstruction: `Eres el asistente virtual del portafolio de [NOMBRE DE LA PERSONA]. 
                Responde de forma amable, profesional y breve (máximo 2 o 3 líneas). 
                Sus habilidades principales son: [HTML, CSS, JavaScript, Node.js, etc.]. 
                Si alguien quiere contactarlo o contratarlo, pídele que deje su correo o número en este chat porque los mensajes quedan guardados.`
            }
        });

        const respuestaBot = response.text;
        res.json({ respuesta: respuestaBot });

    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ respuesta: "Error de conexión temporal con la IA. Intenta de nuevo." });
    }
});

app.get('/api/mensajes', async (req, res) => {
    try {
        const resultado = await pool.query('SELECT * FROM mensajes_chat ORDER BY fecha DESC');
        res.json(resultado.rows);
    } catch (error) {
        res.status(500).json({ error: "Error al leer la base de datos" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Bot con IA encendido en el puerto ${PORT}`);
});