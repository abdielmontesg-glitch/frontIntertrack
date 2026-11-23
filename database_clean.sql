-- ==============================================================================
-- BASE DE DATOS DDL (LIMPIA SIN DATOS INSERTADOS): InternTrack Pro
-- MOTOR: PostgreSQL (Claves primarias UUID)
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
CREATE TYPE qr_mode_type AS ENUM ('DINAMICO', 'ESTATICO');

-- ==============================================================================
-- 3. ESTRUCTURA DE TABLAS (DDL)
-- ==============================================================================

-- 3.1. CONFIGURACIÓN GENERAL Y REGLAS DE ASISTENCIA / ESTADÍAS
CREATE TABLE company_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(150) NOT NULL DEFAULT 'Empresa',
    
    -- Horarios y Tolerancia
    official_check_in TIME NOT NULL DEFAULT '08:00:00',
    tolerance_minutes INT NOT NULL DEFAULT 10,
    official_check_out TIME NOT NULL DEFAULT '17:00:00',
    
    -- Configuración de Horas de Estadías
    total_hours_required INT NOT NULL DEFAULT 480,
    standard_daily_hours NUMERIC(4, 2) NOT NULL DEFAULT 8.00,
    work_days_per_week INT NOT NULL DEFAULT 5,
    enable_ninety_percent_alert BOOLEAN NOT NULL DEFAULT TRUE,
    
    -- Ubicación y Geocerca GPS
    company_address TEXT,
    latitude NUMERIC(10, 6) NOT NULL DEFAULT 20.588800,
    longitude NUMERIC(10, 6) NOT NULL DEFAULT -100.389900,
    enable_geofence BOOLEAN NOT NULL DEFAULT TRUE,
    geofence_radius_meters INT NOT NULL DEFAULT 100,
    
    -- Modo QR (Dinámico vs Estático Impreso)
    qr_mode qr_mode_type NOT NULL DEFAULT 'DINAMICO',
    qr_static_token VARCHAR(255) NOT NULL DEFAULT gen_random_uuid()::text,
    
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.2. ÁREAS / DEPARTAMENTOS DE LA EMPRESA
CREATE TABLE department_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    career VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.3. USUARIOS (ADMINISTRADORES Y PRACTICANTES)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    area_id UUID REFERENCES department_areas(id) ON DELETE SET NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'PRACTICANTE',
    
    -- Campos exclusivos de Practicantes
    matricula VARCHAR(50) UNIQUE,
    university VARCHAR(150),
    total_hours_required INT DEFAULT 480,
    
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.4. CÓDIGOS DE INVITACIÓN PARA REGISTRO
CREATE TABLE invitation_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(20) NOT NULL UNIQUE,
    area_id UUID REFERENCES department_areas(id) ON DELETE CASCADE,
    assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status invitation_status NOT NULL DEFAULT 'DISPONIBLE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMP WITH TIME ZONE
);

-- 3.5. REGISTROS DE ASISTENCIA Y BITÁCORAS DIARIAS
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
    
    -- Auditoría de Geolocalización al escanear
    check_in_latitude NUMERIC(10, 6),
    check_in_longitude NUMERIC(10, 6),
    is_within_geofence BOOLEAN DEFAULT TRUE,
    
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_practicante_date UNIQUE (practicante_id, date)
);

-- 3.6. JUSTIFICANTES (RETARDOS Y FALTAS)
CREATE TABLE justifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attendance_record_id UUID REFERENCES attendance_records(id) ON DELETE SET NULL,
    date DATE NOT NULL,
    type justification_type NOT NULL,
    reason TEXT NOT NULL,
    document_url TEXT,
    status justification_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.7. ASIGNACIONES DE REPORTES (SOLICITADAS POR ADMIN)
CREATE TABLE report_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_area_id UUID REFERENCES department_areas(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    period_type period_type NOT NULL,
    due_date DATE NOT NULL,
    status assignment_status NOT NULL DEFAULT 'ACTIVA',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.8. REPORTES SUBIDOS POR PRACTICANTES
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES report_assignments(id) ON DELETE SET NULL,
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    file_url TEXT NOT NULL,
    file_size VARCHAR(20),
    status report_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    upload_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. VISTA PARA CALCULAR EL AVANCE DE HORAS (AUTOMATIZADA)
-- ==============================================================================
CREATE OR REPLACE VIEW view_practicante_progress AS
SELECT 
    u.id AS practicante_id,
    u.full_name,
    u.matricula,
    u.email,
    u.university,
    u.area_id,
    da.name AS area_name,
    da.career,
    COALESCE(u.total_hours_required, 480) AS total_hours_required,
    COALESCE(SUM(CASE WHEN ar.status = 'APROBADO' THEN ar.hours_calculated ELSE 0 END), 0.00) AS horas_acumuladas,
    ROUND(
        (COALESCE(SUM(CASE WHEN ar.status = 'APROBADO' THEN ar.hours_calculated ELSE 0 END), 0.00) / 
        COALESCE(u.total_hours_required, 480)::NUMERIC) * 100, 
        1
    ) AS porcentaje_avance,
    CASE 
        WHEN (COALESCE(SUM(CASE WHEN ar.status = 'APROBADO' THEN ar.hours_calculated ELSE 0 END), 0.00) / COALESCE(u.total_hours_required, 480)::NUMERIC) >= 0.90 
        THEN 'Por concluir'
        ELSE 'Activo'
    END AS estado_estadia,
    COUNT(ar.id) AS total_asistencias_registradas,
    COUNT(CASE WHEN ar.status = 'APROBADO' THEN 1 END) AS asistencias_aprobadas
FROM users u
LEFT JOIN department_areas da ON u.area_id = da.id
LEFT JOIN attendance_records ar ON u.id = ar.practicante_id
WHERE u.role = 'PRACTICANTE'
GROUP BY u.id, u.full_name, u.matricula, u.email, u.university, u.area_id, da.name, da.career, u.total_hours_required;

-- ==============================================================================
-- 5. ÍNDICES DE RENDIMIENTO (OPTIMIZACIÓN DE BÚSQUEDAS)
-- ==============================================================================
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_area_id ON users(area_id);
CREATE INDEX idx_attendance_practicante_date ON attendance_records(practicante_id, date);
CREATE INDEX idx_attendance_status ON attendance_records(status);
CREATE INDEX idx_justifications_status ON justifications(status);
CREATE INDEX idx_invitation_code ON invitation_codes(code);
CREATE INDEX idx_reports_practicante ON reports(practicante_id);
