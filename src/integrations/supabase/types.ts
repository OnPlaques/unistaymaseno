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
      hostel_reviews: {
        Row: {
          comment: string | null
          created_at: string
          hostel_id: string
          id: string
          rating: number
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          hostel_id: string
          id?: string
          rating: number
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          hostel_id?: string
          id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_reviews_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_reviews_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "hostels_public"
            referencedColumns: ["id"]
          },
        ]
      }
      hostels: {
        Row: {
          amenities: string[]
          approval_status: Database["public"]["Enums"]["approval_status"]
          billing_period: Database["public"]["Enums"]["billing_period"]
          campus: Database["public"]["Enums"]["campus"]
          created_at: string
          deposit: number | null
          description: string | null
          fraud_flags: string[]
          id: string
          landlord_id: string
          latitude: number | null
          location_text: string | null
          longitude: number | null
          photos: string[]
          rent: number
          status: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at: string
          verified: boolean
          whatsapp: string | null
        }
        Insert: {
          amenities?: string[]
          approval_status?: Database["public"]["Enums"]["approval_status"]
          billing_period?: Database["public"]["Enums"]["billing_period"]
          campus: Database["public"]["Enums"]["campus"]
          created_at?: string
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[]
          id?: string
          landlord_id: string
          latitude?: number | null
          location_text?: string | null
          longitude?: number | null
          photos?: string[]
          rent: number
          status?: Database["public"]["Enums"]["hostel_status"]
          title: string
          updated_at?: string
          verified?: boolean
          whatsapp?: string | null
        }
        Update: {
          amenities?: string[]
          approval_status?: Database["public"]["Enums"]["approval_status"]
          billing_period?: Database["public"]["Enums"]["billing_period"]
          campus?: Database["public"]["Enums"]["campus"]
          created_at?: string
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[]
          id?: string
          landlord_id?: string
          latitude?: number | null
          location_text?: string | null
          longitude?: number | null
          photos?: string[]
          rent?: number
          status?: Database["public"]["Enums"]["hostel_status"]
          title?: string
          updated_at?: string
          verified?: boolean
          whatsapp?: string | null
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
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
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
          sleep: string
          smoking: boolean
          social: string
          study_style: string
          updated_at: string
          user_id: string
          whatsapp: string
        }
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
    }
    Views: {
      hostels_public: {
        Row: {
          amenities: string[] | null
          approval_status: Database["public"]["Enums"]["approval_status"] | null
          billing_period: Database["public"]["Enums"]["billing_period"] | null
          campus: Database["public"]["Enums"]["campus"] | null
          created_at: string | null
          deposit: number | null
          description: string | null
          fraud_flags: string[] | null
          id: string | null
          landlord_id: string | null
          latitude: number | null
          location_text: string | null
          longitude: number | null
          photos: string[] | null
          rent: number | null
          status: Database["public"]["Enums"]["hostel_status"] | null
          title: string | null
          updated_at: string | null
          verified: boolean | null
        }
        Insert: {
          amenities?: string[] | null
          approval_status?:
            | Database["public"]["Enums"]["approval_status"]
            | null
          billing_period?: Database["public"]["Enums"]["billing_period"] | null
          campus?: Database["public"]["Enums"]["campus"] | null
          created_at?: string | null
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[] | null
          id?: string | null
          landlord_id?: string | null
          latitude?: number | null
          location_text?: string | null
          longitude?: number | null
          photos?: string[] | null
          rent?: number | null
          status?: Database["public"]["Enums"]["hostel_status"] | null
          title?: string | null
          updated_at?: string | null
          verified?: boolean | null
        }
        Update: {
          amenities?: string[] | null
          approval_status?:
            | Database["public"]["Enums"]["approval_status"]
            | null
          billing_period?: Database["public"]["Enums"]["billing_period"] | null
          campus?: Database["public"]["Enums"]["campus"] | null
          created_at?: string | null
          deposit?: number | null
          description?: string | null
          fraud_flags?: string[] | null
          id?: string | null
          landlord_id?: string | null
          latitude?: number | null
          location_text?: string | null
          longitude?: number | null
          photos?: string[] | null
          rent?: number | null
          status?: Database["public"]["Enums"]["hostel_status"] | null
          title?: string | null
          updated_at?: string | null
          verified?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "student" | "landlord" | "admin"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["student", "landlord", "admin"],
      approval_status: ["pending", "approved", "rejected"],
      billing_period: ["monthly", "semester"],
      campus: ["main", "kisumu", "yala"],
      hostel_status: ["available", "reserved", "booked"],
      verification_status: ["pending", "approved", "rejected"],
    },
  },
} as const
