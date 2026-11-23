-- ==============================================================================
-- BASE DE DATOS COMPLETA Y ACTUALIZADA: InternTrack Pro (Control de Asistencia QR)
-- MOTOR: PostgreSQL (Claves primarias UUID + Roles ADMIN y PRACTICANTE)
-- INCLUYE: Configuración de horas de estadía, GPS, geocerca, modo QR, universidades
--          y vista calculada de progreso por practicante y área.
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

-- 3.1. TABLA: CONFIGURACIÓN GENERAL Y REGLAS DE ASISTENCIA / ESTADÍA
CREATE TABLE company_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(150) NOT NULL DEFAULT 'Tech Solutions S.A.',
    
    -- Reglas de Horarios y Tolerancia
    official_check_in TIME NOT NULL DEFAULT '08:00:00',
    tolerance_minutes INT NOT NULL DEFAULT 10,
    official_check_out TIME NOT NULL DEFAULT '17:00:00',
    
    -- Configuración de Horas de Estadías (Nuevos campos del Admin)
    total_hours_required INT NOT NULL DEFAULT 480,          -- Meta estándar (ej. 480 o 500 hrs)
    standard_daily_hours NUMERIC(4, 2) NOT NULL DEFAULT 8.00, -- Horas calculadas por jornada completa
    work_days_per_week INT NOT NULL DEFAULT 5,              -- 5 o 6 días laborales semanales
    enable_ninety_percent_alert BOOLEAN NOT NULL DEFAULT TRUE, -- Alerta al superar 90% (432 hrs)
    
    -- Ubicación Oficial y Geocerca GPS
    company_address TEXT NOT NULL DEFAULT 'Av. Tecnológico #120, Col. Centro, Querétaro, Qro.',
    latitude NUMERIC(10, 6) NOT NULL DEFAULT 20.588800,
    longitude NUMERIC(10, 6) NOT NULL DEFAULT -100.389900,
    enable_geofence BOOLEAN NOT NULL DEFAULT TRUE,
    geofence_radius_meters INT NOT NULL DEFAULT 100,        -- Radio perimetral permitido (ej. 100m)
    
    -- Modo de Código QR de Empresa (Dinámico vs Estático Impreso)
    qr_mode qr_mode_type NOT NULL DEFAULT 'DINAMICO',
    qr_static_token VARCHAR(255) NOT NULL DEFAULT 'QR-STATIC-OFFICIAL-POINT-2026',
    
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.2. TABLA: ÁREAS / DEPARTAMENTOS DE LA EMPRESA
CREATE TABLE department_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,                      -- ej. Mantenimiento Industrial
    career VARCHAR(120) NOT NULL,                           -- ej. Ing. Mecatrónica
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.3. TABLA: USUARIOS (Administradores y Practicantes)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    area_id UUID REFERENCES department_areas(id) ON DELETE SET NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'PRACTICANTE',          -- 'ADMIN' o 'PRACTICANTE'
    
    -- Campos exclusivos de Practicantes
    matricula VARCHAR(50) UNIQUE,                           -- Matrícula estudiantil
    university VARCHAR(150),                                -- ej. 'UTQ', 'ITQ', 'UTEQ', 'UPQ'
    total_hours_required INT DEFAULT 480,                   -- Horas asignadas a su plan de estudios
    
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.4. TABLA: CÓDIGOS DE INVITACIÓN / REGISTRO
CREATE TABLE invitation_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(20) NOT NULL UNIQUE,                       -- ej. ITP-2026-X89A
    area_id UUID REFERENCES department_areas(id) ON DELETE CASCADE,
    assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status invitation_status NOT NULL DEFAULT 'DISPONIBLE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMP WITH TIME ZONE
);

-- 3.5. TABLA: REGISTROS DE ASISTENCIA, BITÁCORAS Y VALIDACIÓN GPS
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
    is_within_geofence BOOLEAN DEFAULT TRUE,                -- Verificación de presencia física
    
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_practicante_date UNIQUE (practicante_id, date)
);

-- 3.6. TABLA: JUSTIFICANTES (RETARDOS Y FALTAS)
CREATE TABLE justifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attendance_record_id UUID REFERENCES attendance_records(id) ON DELETE SET NULL,
    date DATE NOT NULL,
    type justification_type NOT NULL,
    reason TEXT NOT NULL,
    document_url TEXT,                                      -- Enlace al comprobante PDF
    status justification_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3.7. TABLA: ASIGNACIONES DE REPORTES (Creados por Administradores)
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

-- 3.8. TABLA: REPORTES SUBIDOS POR PRACTICANTES
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES report_assignments(id) ON DELETE SET NULL,
    practicante_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    file_url TEXT NOT NULL,                                 -- Ruta al PDF en el servidor
    file_size VARCHAR(20),                                  -- ej. '2.4 MB'
    status report_status NOT NULL DEFAULT 'PENDIENTE',
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    upload_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. VISTAS SQL (ALIMENTAN DIRECTAMENTE EL FRONTEND)
-- ==============================================================================

-- Vista que calcula el progreso de horas y asistencia por practicante
-- (Usada en el Modal de Áreas en Admin y en el Dashboard del Practicante)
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
    END AS estado_estadía,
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

-- ==============================================================================
-- 6. DATOS DE PRUEBA Y DEMOSTRACIÓN (SEED DATA)
-- ==============================================================================

-- 6.1. Configuración Inicial de la Empresa
INSERT INTO company_settings (
    company_name, official_check_in, tolerance_minutes, official_check_out,
    total_hours_required, standard_daily_hours, work_days_per_week, enable_ninety_percent_alert,
    company_address, latitude, longitude, enable_geofence, geofence_radius_meters, qr_mode
) VALUES (
    'Tech Solutions S.A.', '08:00:00', 10, '17:00:00',
    480, 8.00, 5, TRUE,
    'Av. Tecnológico #120, Col. Centro, Querétaro, Qro.', 20.588800, -100.389900, TRUE, 100, 'DINAMICO'
);

-- 6.2. Áreas de la Empresa
INSERT INTO department_areas (id, name, career) VALUES
('e4b39a81-12ef-4c6d-92a1-0f81a7428101', 'Mantenimiento Industrial', 'Ing. Mecatrónica'),
('e4b39a81-12ef-4c6d-92a1-0f81a7428102', 'Desarrollo de Software', 'TSU Tecnologías de la Información'),
('e4b39a81-12ef-4c6d-92a1-0f81a7428103', 'Calidad y Procesos', 'Ing. Industrial');

-- 6.3. Usuarios Iniciales (Supervisor y Practicantes)
INSERT INTO users (id, area_id, full_name, email, password_hash, role, matricula, university, total_hours_required) VALUES
('11111111-2222-3333-4444-555555555555', NULL, 'Carlos Mendoza (Supervisor)', 'admin@empresa.com', '$2b$12$e8Kz.1v...', 'ADMIN', NULL, NULL, NULL),
('7a89f310-9b42-45e1-88f2-12a84b9101ff', 'e4b39a81-12ef-4c6d-92a1-0f81a7428101', 'Juan Pérez López', 'juan.perez@itq.edu.mx', '$2b$12$e8Kz.1v...', 'PRACTICANTE', '2023320015', 'ITQ', 480),
('7a89f310-9b42-45e1-88f2-12a84b9102ff', 'e4b39a81-12ef-4c6d-92a1-0f81a7428102', 'Ana Gómez', 'ana.gomez@utq.edu.mx', '$2b$12$e8Kz.1v...', 'PRACTICANTE', '2023351001', 'UTQ', 480);

-- 6.4. Códigos de Invitación
INSERT INTO invitation_codes (code, area_id, assigned_to_user_id, created_by_user_id, status) VALUES
('ITP-2026-X89A', 'e4b39a81-12ef-4c6d-92a1-0f81a7428101', '7a89f310-9b42-45e1-88f2-12a84b9101ff', '11111111-2222-3333-4444-555555555555', 'USADO'),
('ITP-2026-QR7M', 'e4b39a81-12ef-4c6d-92a1-0f81a7428101', NULL, '11111111-2222-3333-4444-555555555555', 'DISPONIBLE');

-- 6.5. Registros de Asistencia
INSERT INTO attendance_records (id, practicante_id, date, check_in, check_out, bitacora, late_minutes, hours_calculated, status, is_within_geofence, reviewed_by_user_id) VALUES
('b102948a-5541-4822-ba90-ef1294819201', '7a89f310-9b42-45e1-88f2-12a84b9101ff', '2026-09-20', '08:02:00', '16:05:00', 'Mantenimiento preventivo al servidor local y pruebas de red.', 2, 8.00, 'APROBADO', TRUE, '11111111-2222-3333-4444-555555555555'),
('b102948a-5541-4822-ba90-ef1294819202', '7a89f310-9b42-45e1-88f2-12a84b9102ff', '2026-09-20', '08:00:00', '16:00:00', 'Desarrollo de módulos en React y Next.js.', 0, 8.00, 'APROBADO', TRUE, '11111111-2222-3333-4444-555555555555');
