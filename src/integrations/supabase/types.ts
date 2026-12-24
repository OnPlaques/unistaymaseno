export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string
          read: boolean
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message: string
          read?: boolean
          title: string
          type?: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          title?: string
          type?: string
        }
        Relationships: []
      }
      booking_requests: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          confirmed_at: string | null
          created_at: string
          hostel_id: string
          id: string
          landlord_confirmed: boolean
          landlord_id: string
          reservation_expires_at: string | null
          status: string
          student_confirmed: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          hostel_id: string
          id?: string
          landlord_confirmed?: boolean
          landlord_id: string
          reservation_expires_at?: string | null
          status?: string
          student_confirmed?: boolean
          student_id: string
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          hostel_id?: string
          id?: string
          landlord_confirmed?: boolean
          landlord_id?: string
          reservation_expires_at?: string | null
          status?: string
          student_confirmed?: boolean
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          hostel_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hostel_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hostel_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_alerts: {
        Row: {
          created_at: string
          id: string
          landlord_id: string
          matched_with: string | null
          reason: string
          resolved: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          landlord_id: string
          matched_with?: string | null
          reason: string
          resolved?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          landlord_id?: string
          matched_with?: string | null
          reason?: string
          resolved?: boolean
        }
        Relationships: []
      }
      hostel_media: {
        Row: {
          created_at: string
          exif_lat: number | null
          exif_lng: number | null
          hostel_id: string
          id: string
          is_live_capture: boolean
          landlord_id: string
          media_type: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exif_lat?: number | null
          exif_lng?: number | null
          hostel_id: string
          id?: string
          is_live_capture?: boolean
          landlord_id: string
          media_type: string
          url: string
        }
        Update: {
          created_at?: string
          exif_lat?: number | null
          exif_lng?: number | null
          hostel_id?: string
          id?: string
          is_live_capture?: boolean
          landlord_id?: string
          media_type?: string
          url?: string
        }
        Relationships: []
      }
      hostel_reviews: {
        Row: {
          cleanliness: number | null
          comment: string | null
          created_at: string
          hostel_id: string
          id: string
          rating: number | null
          reviewer_name: string | null
          security: number | null
          user_id: string
          water: number | null
          wifi: number | null
        }
        ComputedFields: never
        Insert: {
          cleanliness?: number | null
          comment?: string | null
          created_at?: string
          hostel_id: string
          id?: string
          rating?: number | null
          reviewer_name?: string | null
          security?: number | null
          user_id: string
          water?: number | null
          wifi?: number | null
        }
        Update: {
          cleanliness?: number | null
          comment?: string | null
          created_at?: string
          hostel_id?: string
          id?: string
          rating?: number | null
          reviewer_name?: string | null
          security?: number | null
          user_id?: string
          water?: number | null
          wifi?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hostel_reviews_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
      hostels: {
        Row: {
          amenities: string[]
          approval_status: Database["public"]["Enums"]["approval_status"]
          available_rooms: number
          billing_period: Database["public"]["Enums"]["billing_period"]
          booking_mode: string
          campus: Database["public"]["Enums"]["campus"]
          created_at: string
          deposit: number | null
          description: string | null
          fraud_flags: string[]
          id: string
          is_full: boolean
          landlord_id: string
          landlord_name: string | null
          latitude: number | null
          listing_expires_at: string | null
          listing_fee_paid: boolean
          location_text: string | null
          longitude: number | null
          people_per_room: number
          photos: string[]
          rent: number
          room_type: string | null
          services: string[]
          status: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at: string
          verified: boolean
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          amenities?: string[]
          approval_status?: Database["public"]["Enums"]["approval_status"]
          available_rooms?: number
          billing_period?: Database["public"]["Enums"]["billing_period"]
          booking_mode?: string
          campus: Database["public"]["Enums"]["campus"]
          created_at?: string
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[]
          id?: string
          is_full?: boolean
          landlord_id: string
          landlord_name?: string | null
          latitude?: number | null
          listing_expires_at?: string | null
          listing_fee_paid?: boolean
          location_text?: string | null
          longitude?: number | null
          people_per_room?: number
          photos?: string[]
          rent: number
          room_type?: string | null
          services?: string[]
          status?: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at?: string
          verified?: boolean
          whatsapp?: string | null
        }
        Update: {
          amenities?: string[]
          approval_status?: Database["public"]["Enums"]["approval_status"]
          available_rooms?: number
          billing_period?: Database["public"]["Enums"]["billing_period"]
          booking_mode?: string
          campus?: Database["public"]["Enums"]["campus"]
          created_at?: string
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[]
          id?: string
          is_full?: boolean
          landlord_id?: string
          landlord_name?: string | null
          latitude?: number | null
          listing_expires_at?: string | null
          listing_fee_paid?: boolean
          location_text?: string | null
          longitude?: number | null
          people_per_room?: number
          photos?: string[]
          rent?: number
          room_type?: string | null
          services?: string[]
          status?: Database["public"]["Enums"]["hostel_status"]
          title?: string
          updated_at?: string
          verified?: boolean
          whatsapp?: string | null
        }
        Relationships: []
      }
      hostels_public: {
        Row: {
          amenities: string[]
          approval_status: Database["public"]["Enums"]["approval_status"]
          available_rooms: number
          billing_period: Database["public"]["Enums"]["billing_period"]
          booking_mode: string
          campus: Database["public"]["Enums"]["campus"]
          created_at: string
          deposit: number | null
          description: string | null
          id: string
          is_full: boolean
          landlord_id: string
          landlord_name: string | null
          latitude: number | null
          listing_expires_at: string | null
          listing_fee_paid: boolean
          location_text: string | null
          longitude: number | null
          people_per_room: number
          photos: string[]
          rent: number
          room_type: string | null
          services: string[]
          status: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          amenities?: string[]
          approval_status: Database["public"]["Enums"]["approval_status"]
          available_rooms?: number
          billing_period: Database["public"]["Enums"]["billing_period"]
          booking_mode?: string
          campus: Database["public"]["Enums"]["campus"]
          created_at: string
          deposit?: number | null
          description?: string | null
          id: string
          is_full?: boolean
          landlord_id: string
          landlord_name?: string | null
          latitude?: number | null
          listing_expires_at?: string | null
          listing_fee_paid?: boolean
          location_text?: string | null
          longitude?: number | null
          people_per_room?: number
          photos?: string[]
          rent: number
          room_type?: string | null
          services?: string[]
          status: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at: string
          verified: boolean
        }
        Update: {
          amenities?: string[]
          approval_status?: Database["public"]["Enums"]["approval_status"]
          available_rooms?: number
          billing_period?: Database["public"]["Enums"]["billing_period"]
          booking_mode?: string
          campus?: Database["public"]["Enums"]["campus"]
          created_at?: string
          deposit?: number | null
          description?: string | null
          id?: string
          is_full?: boolean
          landlord_id?: string
          landlord_name?: string | null
          latitude?: number | null
          listing_expires_at?: string | null
          listing_fee_paid?: boolean
          location_text?: string | null
          longitude?: number | null
          people_per_room?: number
          photos?: string[]
          rent?: number
          room_type?: string | null
          services?: string[]
          status?: Database["public"]["Enums"]["hostel_status"]
          title?: string
          updated_at?: string
          verified?: boolean
        }
        Relationships: []
      }
      hostels_teaser: {
        Row: {
          approval_status: Database["public"]["Enums"]["approval_status"]
          billing_period: Database["public"]["Enums"]["billing_period"]
          campus: Database["public"]["Enums"]["campus"]
          created_at: string
          id: string
          is_full: boolean
          listing_expires_at: string | null
          photos: string[]
          rent: number
          room_type: string | null
          status: Database["public"]["Enums"]["hostel_status"]
        }
        ComputedFields: never
        Insert: {
          approval_status: Database["public"]["Enums"]["approval_status"]
          billing_period: Database["public"]["Enums"]["billing_period"]
          campus: Database["public"]["Enums"]["campus"]
          created_at?: string
          id: string
          is_full?: boolean
          listing_expires_at?: string | null
          photos?: string[]
          rent: number
          room_type?: string | null
          status?: Database["public"]["Enums"]["hostel_status"]
        }
        Update: {
          approval_status?: Database["public"]["Enums"]["approval_status"]
          billing_period?: Database["public"]["Enums"]["billing_period"]
          campus?: Database["public"]["Enums"]["campus"]
          created_at?: string
          id?: string
          is_full?: boolean
          listing_expires_at?: string | null
          photos?: string[]
          rent?: number
          room_type?: string | null
          status?: Database["public"]["Enums"]["hostel_status"]
        }
        Relationships: []
      }
      landlord_verifications: {
        Row: {
          admin_notes: string | null
          created_at: string
          id: string
          id_document_url: string | null
          selfie_url: string | null
          status: Database["public"]["Enums"]["verification_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          id_document_url?: string | null
          selfie_url?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          id_document_url?: string | null
          selfie_url?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read: boolean
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          admin_note: string | null
          amount: number
          approved_at: string | null
          created_at: string
          hostel_id: string | null
          id: string
          status: string
          transaction_code: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          approved_at?: string | null
          created_at?: string
          hostel_id?: string | null
          id?: string
          status?: string
          transaction_code: string
          type: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          approved_at?: string | null
          created_at?: string
          hostel_id?: string | null
          id?: string
          status?: string
          transaction_code?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banned: boolean
          campus: Database["public"]["Enums"]["campus"] | null
          created_at: string
          flagged: boolean
          free_preview_hostel_id: string | null
          free_preview_used: boolean
          full_name: string | null
          gender: string | null
          id: string
          id_document_url: string | null
          id_skip_reason: string | null
          id_upload_method: string | null
          id_verified: boolean
          landlord_subscription_active: boolean
          landlord_subscription_expires_at: string | null
          onboarding_complete: boolean
          onboarding_lat: number | null
          onboarding_lng: number | null
          phone: string | null
          premium_expires_at: string | null
          subscription_tier: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banned?: boolean
          campus?: Database["public"]["Enums"]["campus"] | null
          created_at?: string
          flagged?: boolean
          free_preview_hostel_id?: string | null
          free_preview_used?: boolean
          full_name?: string | null
          gender?: string | null
          id: string
          id_document_url?: string | null
          id_skip_reason?: string | null
          id_upload_method?: string | null
          id_verified?: boolean
          landlord_subscription_active?: boolean
          landlord_subscription_expires_at?: string | null
          onboarding_complete?: boolean
          onboarding_lat?: number | null
          onboarding_lng?: number | null
          phone?: string | null
          premium_expires_at?: string | null
          subscription_tier?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          banned?: boolean
          campus?: Database["public"]["Enums"]["campus"] | null
          created_at?: string
          flagged?: boolean
          free_preview_hostel_id?: string | null
          free_preview_used?: boolean
          full_name?: string | null
          gender?: string | null
          id?: string
          id_document_url?: string | null
          id_skip_reason?: string | null
          id_upload_method?: string | null
          id_verified?: boolean
          landlord_subscription_active?: boolean
          landlord_subscription_expires_at?: string | null
          onboarding_complete?: boolean
          onboarding_lat?: number | null
          onboarding_lng?: number | null
          phone?: string | null
          premium_expires_at?: string | null
          subscription_tier?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_free_preview_hostel_id_fkey"
            columns: ["free_preview_hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
      roommate_matches: {
        Row: {
          created_at: string
          id: string
          match_score: number
          student_a: string
          student_b: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_score: number
          student_a: string
          student_b: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          match_score?: number
          student_a?: string
          student_b?: string
          updated_at?: string
        }
        Relationships: []
      }
      roommate_profile_cards: {
        Row: {
          active: boolean
          bio: string | null
          budget_max: number
          budget_min: number
          campus: Database["public"]["Enums"]["campus"]
          cleanliness: string
          created_at: string
          drinking: boolean
          gender: string | null
          id: string
          sleep: string
          smoking: boolean
          social: string
          study_style: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string | null
          budget_max: number
          budget_min: number
          campus: Database["public"]["Enums"]["campus"]
          cleanliness: string
          created_at?: string
          drinking?: boolean
          gender?: string | null
          id: string
          sleep: string
          smoking?: boolean
          social: string
          study_style: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bio?: string | null
          budget_max?: number
          budget_min?: number
          campus?: Database["public"]["Enums"]["campus"]
          cleanliness?: string
          created_at?: string
          drinking?: boolean
          gender?: string | null
          id?: string
          sleep?: string
          smoking?: boolean
          social?: string
          study_style?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      roommate_profiles: {
        Row: {
          active: boolean
          bio: string | null
          budget_max: number
          budget_min: number
          campus: Database["public"]["Enums"]["campus"]
          cleanliness: string
          created_at: string
          drinking: boolean
          gender: string | null
          id: string
          phone: string
          sleep: string
          smoking: boolean
          social: string
          study_style: string
          updated_at: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string | null
          budget_max: number
          budget_min: number
          campus: Database["public"]["Enums"]["campus"]
          cleanliness: string
          created_at?: string
          drinking?: boolean
          gender?: string | null
          id?: string
          phone: string
          sleep: string
          smoking?: boolean
          social: string
          study_style: string
          updated_at?: string
          user_id: string
          whatsapp: string
        }
        Update: {
          active?: boolean
          bio?: string | null
          budget_max?: number
          budget_min?: number
          campus?: Database["public"]["Enums"]["campus"]
          cleanliness?: string
          created_at?: string
          drinking?: boolean
          gender?: string | null
          id?: string
          phone?: string
          sleep?: string
          smoking?: boolean
          social?: string
          study_style?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waiting_list: {
        Row: {
          created_at: string
          hostel_id: string
          id: string
          notified: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hostel_id: string
          id?: string
          notified?: boolean
          student_id: string
        }
        Update: {
          created_at?: string
          hostel_id?: string
          id?: string
          notified?: boolean
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiting_list_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      hostel_reviews_ratings: {
        Row: {
          cleanliness: number | null
          created_at: string | null
          hostel_id: string | null
          id: string | null
          rating: number | null
          security: number | null
          water: number | null
          wifi: number | null
        }
        ComputedFields: never
        Insert: {
          cleanliness?: number | null
          created_at?: string | null
          hostel_id?: string | null
          id?: string | null
          rating?: number | null
          security?: number | null
          water?: number | null
          wifi?: number | null
        }
        Update: {
          cleanliness?: number | null
          created_at?: string | null
          hostel_id?: string | null
          id?: string | null
          rating?: number | null
          security?: number | null
          water?: number | null
          wifi?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hostel_reviews_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_cancel_reservation: {
        Args: { _booking_id: string; _reason: string }
        Returns: undefined
      }
      admin_find_user_by_email: {
        Args: { _email: string }
        Returns: {
          email: string
          full_name: string
          id: string
          phone: string
          roles: string[]
        }[]
      }
      approve_payment_request: {
        Args: { _request_id: string }
        Returns: undefined
      }
      can_read_approved_hostel_media: {
        Args: { _object_name: string; _viewer_id: string }
        Returns: boolean
      }
      claim_free_preview: { Args: { _hostel_id: string }; Returns: boolean }
      confirm_booking: { Args: { _booking_id: string }; Returns: Json }
      create_landlord_id_admin_alert: {
        Args: { _kind: string; _reason: string }
        Returns: undefined
      }
      expire_pending_reservations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_hostel_landlord_phone: {
        Args: { _hostel_id: string }
        Returns: string
      }
      get_hostel_whatsapp: { Args: { _hostel_id: string }; Returns: string }
      get_roommate_phone: { Args: { _target_user_id: string }; Returns: string }
      get_roommate_whatsapp: {
        Args: { _target_user_id: string }
        Returns: string
      }
      has_free_preview: {
        Args: { _hostel_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_banned: { Args: { _uid: string }; Returns: boolean }
      is_premium_student: { Args: { _user_id: string }; Returns: boolean }
      is_subscribed_landlord: { Args: { _uid: string }; Returns: boolean }
      join_waiting_list: { Args: { _hostel_id: string }; Returns: undefined }
      landlord_active_listing_count: { Args: { _uid: string }; Returns: number }
      landlord_confirm_reservation: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      landlord_decline_booking: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      landlord_decline_reservation: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      landlord_end_booking: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      landlord_mark_moved_in: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      leave_waiting_list: { Args: { _hostel_id: string }; Returns: undefined }
      notify_booking_counterparty: {
        Args: {
          _body: string
          _booking_id: string
          _link: string
          _title: string
        }
        Returns: undefined
      }
      notify_waiting_list_on_release: {
        Args: { _hostel_id: string }
        Returns: undefined
      }
      reject_payment_request: {
        Args: { _reason: string; _request_id: string }
        Returns: undefined
      }
      request_reservation: { Args: { _hostel_id: string }; Returns: string }
      student_cancel_reservation: {
        Args: { _booking_id: string; _reason: string }
        Returns: undefined
      }
      submit_landlord_subscription_payment: {
        Args: { _transaction_code: string }
        Returns: string
      }
      submit_listing_fee_payment: {
        Args: { _hostel_id: string; _transaction_code: string }
        Returns: string
      }
      submit_student_premium_payment: {
        Args: { _transaction_code: string }
        Returns: string
      }
      upsert_roommate_matches: { Args: { _user_id: string }; Returns: number }
    }
    Enums: {
      app_role: "student" | "landlord" | "admin" | "agent"
      approval_status: "pending" | "approved" | "rejected"
      billing_period: "monthly" | "semester"
      campus: "main" | "kisumu" | "yala"
      hostel_status: "available" | "reserved" | "booked"
      verification_status: "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "landlord", "admin", "agent"],
      approval_status: ["pending", "approved", "rejected"],
      billing_period: ["monthly", "semester"],
      campus: ["main", "kisumu", "yala"],
      hostel_status: ["available", "reserved", "booked"],
      verification_status: ["pending", "approved", "rejected"],
    },
  },
} as const
