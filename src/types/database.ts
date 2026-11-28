
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'super_admin' | 'admin' | 'user';

export type KegiatanStatus =
  | 'Akan Datang'
  | 'Berlangsung'
  | 'Selesai'
  | 'draft'
  | 'aktif'
  | 'selesai';

export type StatusKehadiran = 'Hadir' | 'Izin' | 'Alpha' | 'Sakit' | 'Terlambat';

export interface UserProfile {
  id: string;
  user_id: string;
  nama: string;
  email: string;
  role: UserRole;
  pengurus_id?: string | null;
  created_at: string;
  updated_at: string;
  pengurus?: Pengurus | null;
}

export interface Pengurus {
  id: string;
  nis: string;
  nama_lengkap: string;
  jabatan: string;
  status_aktif: boolean;
  created_at: string;
}

export interface FaceDescriptor {
  id: string;
  pengurus_id: string;
  descriptor: number[];
  created_at: string;
}

export interface PresensiLog {
  id: number;
  pengurus_id: string;
  waktu_presensi: string;
  status_kehadiran: 'Hadir' | 'Izin' | 'Sakit' | 'Terlambat' | string;
  confidence_score: number;
  pengurus?: Pengurus;
}

export interface Kegiatan {
  id: string;
  nama_kegiatan: string;
  deskripsi: string | null;
  lokasi?: string | null;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  toleransi_menit?: number;
  status: KegiatanStatus;
  created_by?: string;
  created_at: string;
  updated_at?: string;
  creator?: UserProfile | null;
}

export interface PengurusOsis {
  id: string;
  nama: string;
  nis: string;
  jabatan: string;
  face_descriptor?: number[] | null;
  status_aktif: boolean;
  created_at: string;
}

export interface PresensiKegiatan {
  id: string;
  kegiatan_id: string;
  pengurus_id: string;
  waktu_hadir: string;
  status_kehadiran: 'Hadir' | 'Izin' | 'Alpha' | string;
  face_similarity: number;
  created_at?: string;
  kegiatan?: Kegiatan;
  pengurus?: PengurusOsis;
}

export interface AdminUser {
  id: string;
  nama: string;
  email: string;
  role: 'super_admin' | 'admin';
  is_active: boolean;
  last_login?: string | null;
  created_at?: string;
}

export type Database = {
  public: {
    Tables: {
      kegiatan: {
        Row: Kegiatan;
        Insert: {
          id?: string;
          nama_kegiatan: string;
          deskripsi?: string | null;
          lokasi?: string | null;
          tanggal: string;
          jam_mulai: string;
          jam_selesai: string;
          toleransi_menit?: number;
          status?: KegiatanStatus;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nama_kegiatan?: string;
          deskripsi?: string | null;
          lokasi?: string | null;
          tanggal?: string;
          jam_mulai?: string;
          jam_selesai?: string;
          toleransi_menit?: number;
          status?: KegiatanStatus;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pengurus_osis: {
        Row: PengurusOsis;
        Insert: {
          id?: string;
          nama: string;
          nis: string;
          jabatan: string;
          face_descriptor?: number[] | Json | null;
          status_aktif?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          nama?: string;
          nis?: string;
          jabatan?: string;
          face_descriptor?: number[] | Json | null;
          status_aktif?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      presensi_kegiatan: {
        Row: PresensiKegiatan;
        Insert: {
          id?: string;
          kegiatan_id: string;
          pengurus_id: string;
          waktu_hadir?: string;
          status_kehadiran?: string;
          face_similarity?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          kegiatan_id?: string;
          pengurus_id?: string;
          waktu_hadir?: string;
          status_kehadiran?: string;
          face_similarity?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'presensi_kegiatan_kegiatan_id_fkey';
            columns: ['kegiatan_id'];
            isOneToOne: false;
            referencedRelation: 'kegiatan';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'presensi_kegiatan_pengurus_id_fkey';
            columns: ['pengurus_id'];
            isOneToOne: false;
            referencedRelation: 'pengurus_osis';
            referencedColumns: ['id'];
          }
        ];
      };
      admin_users: {
        Row: AdminUser;
        Insert: {
          id?: string;
          nama: string;
          email: string;
          password_hash: string;
          role?: 'super_admin' | 'admin';
          is_active?: boolean;
          last_login?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          nama?: string;
          email?: string;
          password_hash?: string;
          role?: 'super_admin' | 'admin';
          is_active?: boolean;
          last_login?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: UserProfile;
        Insert: {
          id?: string;
          user_id: string;
          nama: string;
          email: string;
          role?: UserRole;
          pengurus_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          nama?: string;
          email?: string;
          role?: UserRole;
          pengurus_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_profiles_pengurus_id_fkey';
            columns: ['pengurus_id'];
            isOneToOne: false;
            referencedRelation: 'pengurus';
            referencedColumns: ['id'];
          }
        ];
      };
      pengurus: {
        Row: Pengurus;
        Insert: {
          id?: string;
          nis: string;
          nama_lengkap: string;
          jabatan: string;
          status_aktif?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          nis?: string;
          nama_lengkap?: string;
          jabatan?: string;
          status_aktif?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      face_descriptors: {
        Row: FaceDescriptor;
        Insert: {
          id?: string;
          pengurus_id: string;
          descriptor: number[] | Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          pengurus_id?: string;
          descriptor?: number[] | Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'face_descriptors_pengurus_id_fkey';
            columns: ['pengurus_id'];
            isOneToOne: false;
            referencedRelation: 'pengurus';
            referencedColumns: ['id'];
          }
        ];
      };
      presensi_log: {
        Row: PresensiLog;
        Insert: {
          id?: number;
          pengurus_id: string;
          waktu_presensi?: string;
          status_kehadiran?: string;
          confidence_score: number;
        };
        Update: {
          id?: number;
          pengurus_id?: string;
          waktu_presensi?: string;
          status_kehadiran?: string;
          confidence_score?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_current_pengurus_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_current_profile_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      verify_admin_credentials: {
        Args: { p_email: string; p_password: string };
        Returns: {
          id: string;
          nama: string;
          email: string;
          role: string;
          is_active: boolean;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      kegiatan_status: KegiatanStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
