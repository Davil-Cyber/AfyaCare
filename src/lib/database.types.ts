export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Table<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        { id: string; full_name: string; role: 'patient' | 'clinician' | 'admin'; created_at: string; updated_at: string },
        { id: string; full_name?: string; role?: 'patient' | 'clinician' | 'admin'; created_at?: string; updated_at?: string },
        { full_name?: string; updated_at?: string }
      >
      authorized_patient_access: Table<
        { id: string; patient_id: string; clinician_id: string; granted_by: string; created_at: string; expires_at: string | null; revoked_at: string | null },
        { id?: string; patient_id: string; clinician_id: string; granted_by: string; created_at?: string; expires_at?: string | null; revoked_at?: string | null },
        { revoked_at?: string | null; expires_at?: string | null }
      >
      patient_records: Table<
        { id: string; patient_id: string; created_by: string; record_type: string; content: Json; created_at: string; updated_at: string },
        { id?: string; patient_id?: string; created_by?: string; record_type: string; content: Json; created_at?: string; updated_at?: string },
        { content?: Json; updated_at?: string }
      >
      vital_signs: Table<
        { id: string; record_id: string; patient_id: string; systolic: number | null; diastolic: number | null; heart_rate: number | null; temperature_c: number | null; spo2_percent: number | null; weight_kg: number | null; measured_at: string; created_at: string },
        { id?: string; record_id: string; patient_id: string; systolic?: number | null; diastolic?: number | null; heart_rate?: number | null; temperature_c?: number | null; spo2_percent?: number | null; weight_kg?: number | null; measured_at?: string; created_at?: string },
        Partial<{ systolic: number | null; diastolic: number | null; heart_rate: number | null; temperature_c: number | null; spo2_percent: number | null; weight_kg: number | null; measured_at: string }>
      >
      medications: Table<
        { id: string; record_id: string; patient_id: string; name: string; dosage: string; frequency: string; schedule_times: string[]; start_date: string | null; end_date: string | null; status: string; created_at: string; updated_at: string },
        { id?: string; record_id: string; patient_id: string; name: string; dosage?: string; frequency?: string; schedule_times?: string[]; start_date?: string | null; end_date?: string | null; status?: string; created_at?: string; updated_at?: string },
        Partial<{ name: string; dosage: string; frequency: string; schedule_times: string[]; start_date: string | null; end_date: string | null; status: string; updated_at: string }>
      >
      medication_logs: Table<
        { id: string; medication_id: string; patient_id: string; status: string; recorded_at: string; notes: string; created_at: string },
        { id?: string; medication_id: string; patient_id: string; status: string; recorded_at?: string; notes?: string; created_at?: string },
        Partial<{ status: string; recorded_at: string; notes: string }>
      >
      symptoms: Table<
        { id: string; record_id: string; patient_id: string; name: string; severity: number; duration_minutes: number | null; observations: string; possible_triggers: string[]; observed_at: string; created_at: string },
        { id?: string; record_id: string; patient_id: string; name: string; severity: number; duration_minutes?: number | null; observations?: string; possible_triggers?: string[]; observed_at?: string; created_at?: string },
        Partial<{ name: string; severity: number; duration_minutes: number | null; observations: string; possible_triggers: string[]; observed_at: string }>
      >
      appointments: Table<
        { id: string; record_id: string; patient_id: string; clinician_id: string | null; clinician_name: string; specialty: string; scheduled_at: string; location: string; status: string; preparation_questions: string[]; created_at: string; updated_at: string },
        { id?: string; record_id: string; patient_id: string; clinician_id?: string | null; clinician_name?: string; specialty?: string; scheduled_at: string; location?: string; status?: string; preparation_questions?: string[]; created_at?: string; updated_at?: string },
        Partial<{ clinician_id: string | null; clinician_name: string; specialty: string; scheduled_at: string; location: string; status: string; preparation_questions: string[]; updated_at: string }>
      >
      consultations: Table<
        { id: string; record_id: string; patient_id: string; clinician_id: string | null; appointment_id: string | null; clinician_name: string; notes: string; follow_up_at: string | null; occurred_at: string; created_at: string },
        { id?: string; record_id: string; patient_id: string; clinician_id?: string | null; appointment_id?: string | null; clinician_name?: string; notes?: string; follow_up_at?: string | null; occurred_at?: string; created_at?: string },
        Partial<{ clinician_id: string | null; appointment_id: string | null; clinician_name: string; notes: string; follow_up_at: string | null; occurred_at: string }>
      >
      medical_documents: Table<
        { id: string; patient_id: string; uploaded_by: string; object_path: string; title: string; mime_type: string; file_size_bytes: number | null; category: string; created_at: string },
        { id?: string; patient_id?: string; uploaded_by?: string; object_path: string; title: string; mime_type: string; file_size_bytes?: number | null; category?: string; created_at?: string },
        Partial<{ title: string; mime_type: string; file_size_bytes: number | null; category: string }>
      >
      health_goals: Table<
        { id: string; record_id: string; patient_id: string; title: string; target_value: number | null; current_value: number; target_unit: string; target_date: string | null; status: string; created_at: string; updated_at: string },
        { id?: string; record_id: string; patient_id: string; title: string; target_value?: number | null; current_value?: number; target_unit?: string; target_date?: string | null; status?: string; created_at?: string; updated_at?: string },
        Partial<{ title: string; target_value: number | null; current_value: number; target_unit: string; target_date: string | null; status: string; updated_at: string }>
      >
      notifications: Table<
        { id: string; patient_id: string; created_by: string | null; title: string; body: string; category: string; read_at: string | null; created_at: string },
        { id?: string; patient_id: string; created_by?: string | null; title: string; body?: string; category?: string; read_at?: string | null; created_at?: string },
        Partial<{ title: string; body: string; category: string; read_at: string | null }>
      >
      audit_logs: Table<
        { id: number; patient_id: string; actor_id: string | null; action: string; entity: string; entity_id: string; occurred_at: string },
        { id?: never; patient_id: string; actor_id?: string | null; action: string; entity: string; entity_id: string; occurred_at?: string },
        never
      >
    }
    Views: Record<string, never>
    Functions: {
      can_access_patient: { Args: { target_patient_id: string }; Returns: boolean }
      can_access_patient_folder: { Args: { folder_name: string }; Returns: boolean }
      is_clinician: { Args: { target_user_id: string }; Returns: boolean }
      is_healthcare_professional: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: { profile_role: 'patient' | 'clinician' | 'admin' }
    CompositeTypes: Record<string, never>
  }
}
