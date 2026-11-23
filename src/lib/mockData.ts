export interface DepartmentArea {
  id: string;
  name: string;
  career: string;
  practicantesCount: number;
}

export interface InvitationCode {
  id: string;
  code: string;
  practicanteName?: string;
  areaId?: string;
  areaName?: string;
  createdAt: string;
  status: 'DISPONIBLE' | 'USADO' | 'REVOCADO';
}

export interface AttendanceRecord {
  id: string;
  practicanteId: string;
  practicanteName: string;
  areaName: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  bitacora?: string;
  lateMinutes: number;
  status: 'PENDIENTE' | 'APROBADO' | 'DESAPROBADO';
  hoursCalculated: number;
}

export interface Justification {
  id: string;
  practicanteName: string;
  areaName: string;
  date: string;
  reason: string;
  type: 'RETARDO' | 'FALTA';
  documentName?: string;
  status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
}

export interface ReportAssignment {
  id: string;
  title: string;
  description: string;
  periodType: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL';
  targetArea: string;
  dueDate: string;
  status: 'ACTIVA' | 'CERRADA';
}

export interface ReportItem {
  id: string;
  assignmentId?: string;
  practicanteName: string;
  areaName: string;
  title: string;
  period: string;
  uploadDate: string;
  fileSize: string;
  status: 'PENDIENTE' | 'REVISADO';
}

// Inicializados vacíos para asegurar datos reales de la base de datos
export const INITIAL_AREAS: DepartmentArea[] = [];
export const INITIAL_ASSIGNMENTS: ReportAssignment[] = [];
export const INITIAL_INVITATIONS: InvitationCode[] = [];
export const INITIAL_ATTENDANCE: AttendanceRecord[] = [];
export const INITIAL_JUSTIFICATIONS: Justification[] = [];
export const INITIAL_REPORTS: ReportItem[] = [];
