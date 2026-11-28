
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { pool, initDatabase } from './Config/db.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

// ==============================
// MIDDLEWARE
// ==============================

app.use(cors())
app.use(express.json())

app.set('json replacer', (key, value) =>
  typeof value === 'bigint' ? value.toString() : value
)

// ==============================
// SERVER STATUS
// ==============================

app.get('/', (req, res) => {
  res.json({
    message: 'NEXUS Backend is running',
    status: 'online'
  })
})

// ==============================
// DATABASE HEALTH
// ==============================

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')

    res.json({
      server: 'online',
      database: 'connected'
    })

  } catch (error) {
    res.status(503).json({
      server: 'online',
      database: 'disconnected'
    })
  }
})

// ==============================
// USER LOGIN
// ==============================

app.post('/api/auth/login', async (req, res) => {
  try {
    const { nexId, password } = req.body

    // Validate input
    if (
      typeof nexId !== 'string' ||
      typeof password !== 'string' ||
      !nexId.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: 'Please enter your NEX ID and password.'
      })
    }

    // Find existing user
    const rows = await pool.query(
      `SELECT id, nex_id, full_name,
              password_hash, role, is_active
       FROM users
       WHERE nex_id = ?
       LIMIT 1`,
      [nexId.trim()]
    )

    // Check if user exists
    if (rows.length === 0) {
      return res.status(401).json({
        message: 'Incorrect NEX ID or password.'
      })
    }

    const user = rows[0]

    // Verify hashed password
    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    )

    if (!validPassword) {
      return res.status(401).json({
        message: 'Incorrect NEX ID or password.'
      })
    }

    // Check account status
    if (Number(user.is_active) !== 1) {
      return res.status(403).json({
        message: 'Your account is inactive.'
      })
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        id: String(user.id),
        nexId: user.nex_id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '24h'
      }
    )

    console.log(`[AUTH] Login successful: ${user.nex_id}`)

    // Return authenticated user
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: String(user.id),
        nexId: user.nex_id,
        fullName: user.full_name,
        role: user.role
      }
    })

  } catch (error) {
    console.error('[AUTH ERROR]', error)

    return res.status(500).json({
      message: 'Authentication server error.'
    })
  }
})

// ==============================
// RECEIVE TELEMETRY
// ==============================

app.post('/api/telemetry', async (req, res) => {
  try {
    const {
      mode = 'house',
      battery,
      gas,
      flame = false,
      distance,
      robot_state
    } = req.body

    await pool.query(
      `INSERT INTO telemetry_logs
       (mode, battery, gas, flame, distance, robot_state)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        mode,
        battery ?? null,
        gas ?? null,
        flame,
        distance ?? null,
        robot_state ?? null
      ]
    )

    res.status(201).json({
      success: true,
      message: 'Telemetry received'
    })

  } catch (error) {
    console.error('[TELEMETRY ERROR]', error)

    res.status(500).json({
      message: 'Failed to save telemetry'
    })
  }
})

// ==============================
// LATEST TELEMETRY
// ==============================

app.get('/api/telemetry/latest', async (req, res) => {
  try {
    const rows = await pool.query(`
      SELECT * FROM telemetry_logs
      ORDER BY id DESC
      LIMIT 1
    `)

    res.json(rows[0] || null)

  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch telemetry'
    })
  }
})

// ==============================
// TELEMETRY HISTORY
// ==============================

app.get('/api/telemetry', async (req, res) => {
  try {
    const rows = await pool.query(`
      SELECT * FROM telemetry_logs
      ORDER BY id DESC
      LIMIT 100
    `)

    res.json(rows)

  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch telemetry history'
    })
  }
})

// ==============================
// RFID ATTENDANCE
// ==============================

app.post('/api/attendance', async (req, res) => {
  try {
    const { uid, name, event_type } = req.body

    if (!uid || !['Entry', 'Exit'].includes(event_type)) {
      return res.status(400).json({
        message: 'Invalid attendance data'
      })
    }

    await pool.query(
      `INSERT INTO attendance_logs
       (uid, name, event_type)
       VALUES (?, ?, ?)`,
      [uid, name ?? null, event_type]
    )

    res.status(201).json({
      success: true,
      message: 'Attendance recorded'
    })

  } catch (error) {
    console.error('[ATTENDANCE ERROR]', error)

    res.status(500).json({
      message: 'Failed to record attendance'
    })
  }
})

// ==============================
// GET ATTENDANCE
// ==============================

app.get('/api/attendance', async (req, res) => {
  try {
    const rows = await pool.query(`
      SELECT * FROM attendance_logs
      ORDER BY id DESC
    `)

    res.json(rows)

  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch attendance'
    })
  }
})

// ==============================
// HAZARD ALERTS
// ==============================

app.post('/api/hazards', async (req, res) => {
  try {
    const {
      level = 'critical',
      message
    } = req.body

    if (!message) {
      return res.status(400).json({
        message: 'Alert message is required'
      })
    }

    await pool.query(
      `INSERT INTO hazard_alerts
       (level, message)
       VALUES (?, ?)`,
      [level, message]
    )

    console.log(`[HAZARD] ${message}`)

    res.status(201).json({
      success: true,
      message: 'Hazard alert recorded'
    })

  } catch (error) {
    console.error('[HAZARD ERROR]', error)

    res.status(500).json({
      message: 'Failed to record hazard'
    })
  }
})

// ==============================
// GET HAZARD ALERTS
// ==============================

app.get('/api/hazards', async (req, res) => {
  try {
    const rows = await pool.query(`
      SELECT * FROM hazard_alerts
      ORDER BY id DESC
      LIMIT 100
    `)

    res.json(rows)

  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch hazard alerts'
    })
  }
})

// ==============================
// ROUTE NOT FOUND
// ==============================

app.use((req, res) => {
  res.status(404).json({
    message: 'API route not found',
    method: req.method,
    path: req.originalUrl
  })
})

// ==============================
// START SERVER
// ==============================

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing from .env')
    }

    await initDatabase()

    app.listen(PORT, '0.0.0.0', () => {
      console.log('================================')
      console.log('       NEXUS BACKEND SERVER')
      console.log('================================')
      console.log(`Server: http://localhost:${PORT}`)
      console.log('Database: Connected')
      console.log('Authentication: Enabled')
      console.log('Status: Online')
      console.log('================================')
    })

  } catch (error) {
    console.error('Server startup failed:', error)
    process.exit(1)
  }
}

startServer()
