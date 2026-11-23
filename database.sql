-- ==============================================================================
-- BASE DE DATOS: InternTrack Pro (Control de Asistencia QR)
-- MOTOR: PostgreSQL (Usa UUIDs en lugar de IDs autoincrementables)
-- ==============================================================================

-- 1. Habilitar extensión para generación de UUIDs nativos
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 2. TIPOS ENUMERADOS (ENUMS)
-- ==============================================================================

CREATE TYPE user_role AS ENUM ('ADMIN', 'PRACTICANTE');
CREATE TYPE invitation_status AS ENUM ('DISPONIBLE', 'USADO', 'REVOCADO');
CREATE TYPE attendance_status AS ENUM ('PENDIENTE', 'APROBADO', 'DESAPROBADO');
CREATE TYPE justification_type AS ENUM ('RETARDO', 'FALTA');
CREATE TYPE justification_status AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');
CREATE TYPE period_type AS ENUM ('SEMANAL', 'QUINCENAL', 'MENSUAL', 'FINAL');
CREATE TYPE assignment_status AS ENUM ('ACTIVA', 'CERRADA');
CREATE TYPE report_status AS ENUM ('PENDIENTE', 'REVISADO');

-- ==============================================================================
-- 3. ESTRUCTURA DE TABLAS
-- ==============================================================================

-- 3.1. TABLA: ÁREAS / DEPARTAMENTOS
CREATE TABLE department_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,          -- ej. Mantenimiento Industrial
    career VARCHAR(120) NOT NULL,                 -- ej. Ing. Mecatrónica
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.2. TABLA: USUARIOS (Administradores y Practicantes)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    area_id UUID REFERENCES department_areas(id) ON DELETE SET NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'PRACTICANTE',
    matricula VARCHAR(50) UNIQUE,                -- Requerido para alumnos
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.3. TABLA: CÓDIGOS DE INVITACIÓN / REGISTRO
CREATE TABLE invitation_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(20) NOT NULL UNIQUE,            -- ej. ITP-2026-X89A
    area_id UUID REFERENCES department_areas(id) ON DELETE CASCADE,
    assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status invitation_status NOT NULL DEFAULT 'DISPONIBLE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMP WITH TIME ZONE
);

-- 3.4. TABLA: REGISTROS DE ASISTENCIA Y BITÁCORAS
CREATE TABLE attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    check_in TIME NOT NULL,
    check_out TIME,
    bitacora TEXT,
    late_minutes INT DEFAULT 0,
    hours_calculated NUMERIC(5, 2) DEFAULT 0.00,
    status attendance_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_practicante_date UNIQUE (practicante_id, date)
);

-- 3.5. TABLA: JUSTIFICANTES (RETARDOS Y FALTAS)
CREATE TABLE justifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attendance_record_id UUID REFERENCES attendance_records(id) ON DELETE SET NULL,
    date DATE NOT NULL,
    type justification_type NOT NULL,
    reason TEXT NOT NULL,
    document_url TEXT,                           -- Enlace al documento comprobante
    status justification_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.6. TABLA: ASIGNACIONES DE REPORTES (Entregables)
CREATE TABLE report_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_area_id UUID REFERENCES department_areas(id) ON DELETE SET NULL, -- NULL = 'TODOS'
    title VARCHAR(200) NOT NULL,
    description TEXT,
    period_type period_type NOT NULL,
    due_date DATE NOT NULL,
    status assignment_status NOT NULL DEFAULT 'ACTIVA',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.7. TABLA: REPORTES SUBIDOS POR PRACTICANTES
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES report_assignments(id) ON DELETE SET NULL,
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    file_url TEXT NOT NULL,                      -- Ruta al archivo PDF almacenado
    file_size VARCHAR(20),                       -- ej. '2.4 MB'
    status report_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    upload_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. ÍNDICES DE RENDIMIENTO BÚSQUEDA
-- ==============================================================================

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_area_id ON users(area_id);
CREATE INDEX idx_attendance_practicante_date ON attendance_records(practicante_id, date);
CREATE INDEX idx_attendance_status ON attendance_records(status);
CREATE INDEX idx_justifications_status ON justifications(status);
CREATE INDEX idx_invitation_code ON invitation_codes(code);
CREATE INDEX idx_reports_practicante ON reports(practicante_id);
